import { DataSource } from 'typeorm';
import { CognitoService } from 'src/cognito/cognito.service';
import { UserRepositoryPort } from '../../domain/ports/user.repository.port';
import { User } from '../../entities/user.entity';
import { CreateUserUseCase } from './create-user.use-case';

describe('CreateUserUseCase', () => {
  it('execute_RequestWithExistingId_DoesNotPersistThatId', async () => {
    const repository: Partial<jest.Mocked<UserRepositoryPort>> = {
      findByEmail: jest.fn().mockResolvedValue(null),
      create: jest.fn((user: Partial<User>) => user as User),
      save: jest.fn((user: User) => Promise.resolve(user)),
    };
    const cognito = Object.assign({} as CognitoService, {
      signUp: jest.fn().mockResolvedValue(undefined),
      adminCreateConfirmedUser: jest.fn().mockResolvedValue(undefined),
    });
    const useCase = new CreateUserUseCase(
      repository as UserRepositoryPort,
      cognito,
      {} as DataSource,
    );
    const profile = {
      dniNumber: '0000000000',
      name: 'Ana',
      lastname: 'Test',
      birthdate: new Date('1990-01-01'),
      phone: '0999999999',
      gender: 'F',
      email: 'ana@test.dev',
    };
    const request = { ...profile, id: 'another-user', password: 'secret' };

    await useCase.execute(request);

    expect(repository.save).toHaveBeenCalledWith(profile);
  });

  it.each([
    ['Staff', [{ id: 'role-1' }], 'rejected', 0],
    ['Client', [], 'fulfilled', 1],
  ])(
    'execute_%sWithoutCognitoUser_AllowsOnlyClientRetries',
    async (_account, staffRoles, expectedStatus, expectedActivations) => {
      const existingUser = {
        id: 'user-1',
        email: 'existing@test.dev',
        dniNumber: '0000000000',
      } as User;
      const repository: Partial<jest.Mocked<UserRepositoryPort>> = {
        findByEmail: jest.fn().mockResolvedValue(existingUser),
        findByPhone: jest.fn().mockResolvedValue(null),
        save: jest.fn((user: User) => Promise.resolve(user)),
        clearOtpChallenge: jest.fn().mockResolvedValue(undefined),
      };
      const activateAccount = jest.fn().mockResolvedValue(undefined);
      const cognito = Object.assign({} as CognitoService, {
        adminGetUserStatus: jest.fn().mockResolvedValue(null),
        adminDeleteUser: jest.fn().mockResolvedValue(undefined),
        signUp: activateAccount,
        adminCreateConfirmedUser: activateAccount,
      });
      const dataSource = Object.assign({} as DataSource, {
        query: jest.fn().mockResolvedValue(staffRoles),
      });
      const useCase = new CreateUserUseCase(
        repository as UserRepositoryPort,
        cognito,
        dataSource,
      );

      const [registration] = await Promise.allSettled([
        useCase.execute({
          ...existingUser,
          password: 'secret',
          phone: '0999999999',
        }),
      ]);

      expect(registration.status).toBe(expectedStatus);
      expect(activateAccount).toHaveBeenCalledTimes(expectedActivations);
    },
  );
});
