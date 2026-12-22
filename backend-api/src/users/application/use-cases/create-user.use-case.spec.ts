import { ConflictException } from '@nestjs/common';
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

  it('execute_StaffAccountWithoutCognitoUser_KeepsTheAccount', async () => {
    const existingUser = {
      id: 'staff-1',
      email: 'staff@test.dev',
      dniNumber: '0000000000',
    } as User;
    const repository: Partial<jest.Mocked<UserRepositoryPort>> = {
      findByEmail: jest.fn().mockResolvedValue(existingUser),
      save: jest.fn(),
    };
    const cognito = Object.assign({} as CognitoService, {
      adminGetUserStatus: jest.fn().mockResolvedValue(null),
    });
    const dataSource = Object.assign({} as DataSource, {
      query: jest.fn().mockResolvedValue([{ id: 'role-1' }]),
    });
    const useCase = new CreateUserUseCase(
      repository as UserRepositoryPort,
      cognito,
      dataSource,
    );

    await expect(
      useCase.execute({
        ...existingUser,
        password: 'secret',
        phone: '0999999999',
      }),
    ).rejects.toThrow(ConflictException);

    expect(repository.save).not.toHaveBeenCalled();
  });
});
