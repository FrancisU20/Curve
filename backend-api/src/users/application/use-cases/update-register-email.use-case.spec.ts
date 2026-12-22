import { ForbiddenException } from '@nestjs/common';
import {
  NotAuthorizedException,
  UserNotConfirmedException,
} from '@aws-sdk/client-cognito-identity-provider';
import { CognitoService, CognitoUserStatus } from 'src/cognito/cognito.service';
import { UserRepositoryPort } from '../../domain/ports/user.repository.port';
import { User } from '../../entities/user.entity';
import { UpdateRegisterEmailUseCase } from './update-register-email.use-case';

const OLD_EMAIL = 'old@test.dev';
const NEW_EMAIL = 'new@test.dev';
const UNCONFIRMED_LOGIN = new UserNotConfirmedException({
  message: 'unconfirmed',
  $metadata: {},
});
const WRONG_PASSWORD = new NotAuthorizedException({
  message: 'wrong password',
  $metadata: {},
});

function buildScenario(status: CognitoUserStatus | null, signInError: Error) {
  const repository: Partial<jest.Mocked<UserRepositoryPort>> = {
    findByEmail: jest.fn((email: string) =>
      Promise.resolve(
        email === OLD_EMAIL ? ({ id: 'user-1', email } as User) : null,
      ),
    ),
    save: jest.fn((user: User) => Promise.resolve(user)),
  };
  const cognito = Object.assign({} as CognitoService, {
    adminGetUserStatus: jest.fn().mockResolvedValue(status),
    signIn: jest.fn().mockRejectedValue(signInError),
    adminDeleteUser: jest.fn().mockResolvedValue(undefined),
    signUp: jest.fn().mockResolvedValue(undefined),
  });
  const useCase = new UpdateRegisterEmailUseCase(
    repository as UserRepositoryPort,
    cognito,
  );
  return { useCase, repository, cognito };
}

describe('UpdateRegisterEmailUseCase', () => {
  const originalOtpEnabled = process.env.OTP_ENABLED;

  afterEach(() => {
    if (originalOtpEnabled === undefined) {
      delete process.env.OTP_ENABLED;
      return;
    }
    process.env.OTP_ENABLED = originalOtpEnabled;
  });

  it.each([
    ['OtpDisabled', 'false', 'UNCONFIRMED', UNCONFIRMED_LOGIN],
    ['ConfirmedAccount', 'true', 'CONFIRMED', UNCONFIRMED_LOGIN],
    ['MissingCognitoAccount', 'true', null, UNCONFIRMED_LOGIN],
    ['WrongPassword', 'true', 'UNCONFIRMED', WRONG_PASSWORD],
  ] as const)(
    'execute_%s_RejectsWithoutChanges',
    async (_scenario, otpEnabled, status, signInError) => {
      process.env.OTP_ENABLED = otpEnabled;
      const { useCase, repository, cognito } = buildScenario(
        status,
        signInError,
      );

      await expect(
        useCase.execute(OLD_EMAIL, NEW_EMAIL, 'secret'),
      ).rejects.toThrow(ForbiddenException);

      expect(repository.save).not.toHaveBeenCalled();
      expect(cognito.adminDeleteUser).not.toHaveBeenCalled();
    },
  );

  it('execute_PendingAccountOwner_ChangesTheEmail', async () => {
    process.env.OTP_ENABLED = 'true';
    const { useCase, repository, cognito } = buildScenario(
      'UNCONFIRMED',
      UNCONFIRMED_LOGIN,
    );

    await useCase.execute(OLD_EMAIL, NEW_EMAIL, 'secret');

    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'user-1', email: NEW_EMAIL }),
    );
    expect(cognito.adminDeleteUser).toHaveBeenCalledWith(OLD_EMAIL);
  });
});
