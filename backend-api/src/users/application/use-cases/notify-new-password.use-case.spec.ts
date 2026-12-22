import { BadRequestException } from '@nestjs/common';
import { SmsService } from 'src/sms/sms.service';
import { UserRepositoryPort } from '../../domain/ports/user.repository.port';
import { User } from '../../entities/user.entity';
import { NotifyNewPasswordUseCase } from './notify-new-password.use-case';

describe('NotifyNewPasswordUseCase', () => {
  const originalSmsEnabled = process.env.SMS_ENABLED;

  afterEach(() => {
    if (originalSmsEnabled !== undefined) {
      process.env.SMS_ENABLED = originalSmsEnabled;
    }
  });

  it('execute_SmsDisabled_DoesNotSendTheMessage', async () => {
    delete process.env.SMS_ENABLED;
    const repository: Partial<jest.Mocked<UserRepositoryPort>> = {
      findByEmail: jest.fn().mockResolvedValue({ phone: '0999999999' } as User),
    };
    const sms = Object.assign({} as SmsService, { sendSms: jest.fn() });
    const useCase = new NotifyNewPasswordUseCase(
      repository as UserRepositoryPort,
      sms,
    );

    await expect(useCase.execute('ana@test.dev', 'sms')).rejects.toThrow(
      BadRequestException,
    );

    expect(sms.sendSms).not.toHaveBeenCalled();
  });
});
