import * as argon2 from 'argon2';
import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConfirmForgotPasswordUseCase } from './confirm-forgot-password.use-case';
import { UserRepositoryPort } from '../../domain/ports/user.repository.port';
import { User } from '../../entities/user.entity';
import { CognitoService } from 'src/cognito/cognito.service';
import { SmsService } from 'src/sms/sms.service';

const USER: User = {
  id: 'user-1',
  email: 'clienta@test.dev',
  phone: '0999999999',
} as User;

function buildDataSource(
  otpChallenge: { code: string; expiresAt: Date } | null,
) {
  const challengeRepo = {
    findOne: jest.fn().mockResolvedValue(
      otpChallenge
        ? {
            id: 'challenge-1',
            code: otpChallenge.code,
            expiresAt: otpChallenge.expiresAt,
          }
        : null,
    ),
    delete: jest.fn().mockResolvedValue(undefined),
  };
  const queryRunner = {
    connect: jest.fn().mockResolvedValue(undefined),
    startTransaction: jest.fn().mockResolvedValue(undefined),
    commitTransaction: jest.fn().mockResolvedValue(undefined),
    rollbackTransaction: jest.fn().mockResolvedValue(undefined),
    release: jest.fn().mockResolvedValue(undefined),
    manager: { getRepository: jest.fn().mockReturnValue(challengeRepo) },
  };
  const dataSource = {
    createQueryRunner: jest.fn().mockReturnValue(queryRunner),
  };
  return { dataSource, challengeRepo, queryRunner };
}

function buildUseCase(otpChallenge: { code: string; expiresAt: Date } | null) {
  const repository: Partial<jest.Mocked<UserRepositoryPort>> = {
    findByPhone: jest.fn().mockResolvedValue(USER),
    setOtpChallenge: jest.fn().mockResolvedValue(undefined),
  };
  const cognito: Partial<jest.Mocked<CognitoService>> = {
    adminSetPermanentPassword: jest.fn().mockResolvedValue(undefined),
  };
  const sms: Partial<jest.Mocked<SmsService>> = {
    generateOtp: jest.fn().mockReturnValue('654321'),
    maskPhone: jest.fn().mockReturnValue('****9999'),
    sendSms: jest.fn().mockResolvedValue(undefined),
  };
  const { dataSource, challengeRepo } = buildDataSource(otpChallenge);
  const useCase = new ConfirmForgotPasswordUseCase(
    repository as UserRepositoryPort,
    cognito as unknown as CognitoService,
    sms as unknown as SmsService,
    dataSource as unknown as DataSource,
  );
  return { useCase, repository, cognito, sms, challengeRepo };
}

describe('ConfirmForgotPasswordUseCase — desafío OTP por SMS', () => {
  const originalSmsEnabled = process.env.SMS_ENABLED;

  beforeEach(() => {
    process.env.SMS_ENABLED = 'true';
  });

  afterAll(() => {
    if (originalSmsEnabled === undefined) {
      delete process.env.SMS_ENABLED;
      return;
    }
    process.env.SMS_ENABLED = originalSmsEnabled;
  });

  it('sendOtp_SmsDisabled_DoesNotCreateAChallenge', async () => {
    delete process.env.SMS_ENABLED;
    const { useCase, repository } = buildUseCase(null);

    await expect(useCase.sendOtp('', 'sms', USER.phone)).rejects.toThrow(
      BadRequestException,
    );

    expect(repository.setOtpChallenge).not.toHaveBeenCalled();
  });

  it('confirm_SmsDisabled_KeepsThePasswordWithAValidCode', async () => {
    delete process.env.SMS_ENABLED;
    const { useCase, cognito } = buildUseCase({
      code: await argon2.hash('654321'),
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      useCase.confirm('', '654321', 'NuevaClave123!', 'sms', USER.phone),
    ).rejects.toThrow(BadRequestException);

    expect(cognito.adminSetPermanentPassword).not.toHaveBeenCalled();
  });

  it('genera y guarda el desafío (no en el usuario) al enviar el código', async () => {
    const { useCase, repository } = buildUseCase(null);

    await useCase.sendOtp('', 'sms', USER.phone);

    expect(repository.setOtpChallenge).toHaveBeenCalledWith(
      USER.id,
      expect.any(String),
      expect.any(Date),
    );
    const [, hashedCode] = (repository.setOtpChallenge as jest.Mock).mock
      .calls[0];
    expect(await argon2.verify(hashedCode, '654321')).toBe(true);
  });

  it('restablece la contraseña con el código correcto y consume (borra) el desafío', async () => {
    const hashedCode = await argon2.hash('654321');
    const { useCase, cognito, challengeRepo } = buildUseCase({
      code: hashedCode,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const result = await useCase.confirm(
      '',
      '654321',
      'NuevaClave123!',
      'sms',
      USER.phone,
    );

    expect(result.success).toBe(true);
    expect(cognito.adminSetPermanentPassword).toHaveBeenCalledWith(
      USER.email,
      'NuevaClave123!',
    );
    expect(challengeRepo.delete).toHaveBeenCalledWith({ id: 'challenge-1' });
  });

  it('rechaza un desafío expirado', async () => {
    const hashedCode = await argon2.hash('654321');
    const { useCase } = buildUseCase({
      code: hashedCode,
      expiresAt: new Date(Date.now() - 1_000),
    });

    await expect(
      useCase.confirm('', '654321', 'NuevaClave123!', 'sms', USER.phone),
    ).rejects.toThrow(BadRequestException);
  });
});
