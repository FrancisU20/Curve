import * as argon2 from 'argon2';
import { BadRequestException } from '@nestjs/common';
import { ConfirmEmailUseCase } from './confirm-email.use-case';
import { UserRepositoryPort } from '../../domain/ports/user.repository.port';
import { User } from '../../entities/user.entity';
import { CognitoService } from 'src/cognito/cognito.service';
import { SmsService } from 'src/sms/sms.service';

const USER: User = {
  id: 'user-1',
  email: 'clienta@test.dev',
  phone: '0999999999',
} as User;

function buildUseCase(otpChallenge: { code: string; expiresAt: Date } | null) {
  const repository: Partial<jest.Mocked<UserRepositoryPort>> = {
    findByEmail: jest.fn().mockResolvedValue(USER),
    findByPhone: jest.fn().mockResolvedValue(USER),
    save: jest.fn().mockResolvedValue(USER),
    setOtpChallenge: jest.fn().mockResolvedValue(undefined),
    findOtpChallenge: jest.fn().mockResolvedValue(otpChallenge),
    clearOtpChallenge: jest.fn().mockResolvedValue(undefined),
  };
  const cognito: Partial<jest.Mocked<CognitoService>> = {
    adminGetUserStatus: jest.fn().mockResolvedValue('UNCONFIRMED'),
    adminConfirmSignUp: jest.fn().mockResolvedValue(undefined),
    adminMarkEmailAndPhoneVerified: jest.fn().mockResolvedValue(undefined),
  };
  const sms: Partial<jest.Mocked<SmsService>> = {
    generateOtp: jest.fn().mockReturnValue('123456'),
    maskPhone: jest.fn().mockReturnValue('****9999'),
    sendSms: jest.fn().mockResolvedValue(undefined),
  };
  const useCase = new ConfirmEmailUseCase(
    repository as UserRepositoryPort,
    cognito as unknown as CognitoService,
    sms as unknown as SmsService,
  );
  return { useCase, repository, cognito, sms };
}

describe('ConfirmEmailUseCase — desafío OTP por teléfono', () => {
  it('genera y guarda el desafío (no en el usuario) al enviar el código', async () => {
    const { useCase, repository } = buildUseCase(null);

    await useCase.sendPhoneCode(USER.email, USER.phone);

    expect(repository.setOtpChallenge).toHaveBeenCalledWith(
      USER.id,
      expect.any(String),
      expect.any(Date),
    );
    // El hash guardado nunca es el OTP en texto plano.
    const [, hashedCode] = (repository.setOtpChallenge as jest.Mock).mock
      .calls[0];
    expect(hashedCode).not.toBe('123456');
    expect(await argon2.verify(hashedCode, '123456')).toBe(true);
  });

  it('confirma con el código correcto y limpia el desafío', async () => {
    const hashedCode = await argon2.hash('123456');
    const { useCase, repository, cognito } = buildUseCase({
      code: hashedCode,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const result = await useCase.confirmPhone(USER.email, '123456');

    expect(result.success).toBe(true);
    expect(cognito.adminConfirmSignUp).toHaveBeenCalledWith(USER.email);
    expect(repository.clearOtpChallenge).toHaveBeenCalledWith(USER.id);
  });

  it('rechaza un código incorrecto sin limpiar el desafío', async () => {
    const hashedCode = await argon2.hash('123456');
    const { useCase, repository } = buildUseCase({
      code: hashedCode,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(useCase.confirmPhone(USER.email, '000000')).rejects.toThrow(
      BadRequestException,
    );
    expect(repository.clearOtpChallenge).not.toHaveBeenCalled();
  });

  it('rechaza un desafío expirado', async () => {
    const hashedCode = await argon2.hash('123456');
    const { useCase } = buildUseCase({
      code: hashedCode,
      expiresAt: new Date(Date.now() - 1_000),
    });

    await expect(useCase.confirmPhone(USER.email, '123456')).rejects.toThrow(
      'El código ha expirado. Solicita uno nuevo.',
    );
  });

  it('pide solicitar un código nuevo cuando no hay ningún desafío vigente', async () => {
    const { useCase } = buildUseCase(null);

    await expect(useCase.confirmPhone(USER.email, '123456')).rejects.toThrow(
      'Solicita un código nuevo.',
    );
  });
});
