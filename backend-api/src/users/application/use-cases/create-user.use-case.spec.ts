import { DataSource } from 'typeorm';
import { CognitoService } from 'src/cognito/cognito.service';
import { UserRepositoryPort } from '../../domain/ports/user.repository.port';
import { User } from '../../entities/user.entity';
import { ClientRoleService } from '../client-role.service';
import { CreateUserUseCase } from './create-user.use-case';
import { RenewPendingUserUseCase } from './renew-pending-user.use-case';

const buildUseCase = (
  repository: UserRepositoryPort,
  cognito: CognitoService,
  dataSource: DataSource,
) => {
  const clientRole = new ClientRoleService(dataSource);
  return new CreateUserUseCase(
    repository,
    cognito,
    clientRole,
    new RenewPendingUserUseCase(repository, cognito, clientRole),
  );
};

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
    const useCase = buildUseCase(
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
      const useCase = buildUseCase(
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

describe('CreateUserUseCase registration rules', () => {
  const request = {
    dniNumber: '0000000000',
    name: 'Ana',
    lastname: 'Test',
    birthdate: new Date('1990-01-01'),
    phone: '0999999999',
    gender: 'F',
    email: ' Ana@Test.dev ',
    password: 'secret',
  };
  const pendingUser = {
    ...request,
    id: 'user-1',
    email: 'ana@test.dev',
    photo: 'stored-photo',
  };
  const setOtpEnabled = (enabled: string) =>
    jest.replaceProperty(process, 'env', {
      ...process.env,
      OTP_ENABLED: enabled,
    });

  const arrange = (stored: Partial<User> | null) => {
    const repository = {
      findByEmail: jest.fn().mockResolvedValue(stored && { ...stored }),
      findByPhone: jest.fn().mockResolvedValue(null),
      create: jest.fn((user: Partial<User>) => user as User),
      save: jest.fn((user: User) => Promise.resolve({ id: 'user-1', ...user })),
      deleteById: jest.fn().mockResolvedValue(undefined),
      clearOtpChallenge: jest.fn().mockResolvedValue(undefined),
    };
    const cognito = {
      adminGetUserStatus: jest.fn().mockResolvedValue('UNCONFIRMED'),
      adminDeleteUser: jest.fn().mockResolvedValue(undefined),
      signUp: jest.fn().mockResolvedValue(undefined),
      adminCreateConfirmedUser: jest.fn().mockResolvedValue(undefined),
    };
    const staffRoles: { id: string }[] = [];
    const rowsByQuery = new Map([
      ['FROM roles', [{ id: 'role-1' }]],
      ["r.code <> 'client'", staffRoles],
    ]);
    const dataSource = {
      query: jest.fn<Promise<{ id: string }[]>, [string, string[]?]>((sql) =>
        Promise.resolve(
          [...rowsByQuery].find(([fragment]) => sql.includes(fragment))?.[1] ??
            [],
        ),
      ),
    };
    const useCase = buildUseCase(
      Object.assign({} as UserRepositoryPort, repository),
      Object.assign({} as CognitoService, cognito),
      Object.assign({} as DataSource, dataSource),
    );
    const register = (extraFields = {}) =>
      useCase.execute({ ...request, ...extraFields }, 'tenant-1');
    return { repository, cognito, dataSource, staffRoles, register };
  };

  beforeEach(() => {
    setOtpEnabled('false');
    jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ['newAccount', null, 'false', 201, 'adminCreateConfirmedUser'],
    ['newAccount', null, 'true', 201, 'signUp'],
    ['pendingAccount', pendingUser, 'false', 200, 'adminCreateConfirmedUser'],
    ['pendingAccount', pendingUser, 'true', 200, 'signUp'],
  ] as const)(
    'execute_%s_registersIdentityAndClientRole (%#)',
    async (_case, stored, otpEnabled, statusCode, activation) => {
      setOtpEnabled(otpEnabled);
      const { cognito, dataSource, register } = arrange(stored);

      const registration = await register();

      expect(registration).toMatchObject({
        statusCode,
        data: {
          userId: 'user-1',
          email: 'ana@test.dev',
          requiresVerification: otpEnabled === 'true',
        },
      });
      expect(cognito[activation]).toHaveBeenCalledWith(
        'ana@test.dev',
        'secret',
        'client',
        request.dniNumber,
        expect.any(String),
      );
      expect(dataSource.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO user_tenant_roles'),
        ['user-1', 'tenant-1', 'role-1'],
      );
    },
  );

  it('execute_pendingAccountWithExtraFields_savesOnlyProfileAndReplacesIdentity', async () => {
    const { repository, cognito, register } = arrange({
      ...pendingUser,
      name: 'Previous name',
    });

    const registration = await register({
      id: 'another-user',
      activeBranchId: 'another-branch',
    });

    expect(repository.save).toHaveBeenCalledWith(pendingUser);
    expect(repository.clearOtpChallenge).toHaveBeenCalledWith('user-1');
    expect(cognito.adminDeleteUser).toHaveBeenCalledWith('ana@test.dev');
    expect(cognito.adminDeleteUser.mock.invocationCallOrder[0]).toBeLessThan(
      cognito.adminCreateConfirmedUser.mock.invocationCallOrder[0],
    );
    expect(registration.message).toBe(
      'Cuenta actualizada y activada. Ya puedes iniciar sesión.',
    );
  });

  it('execute_staffWithoutIdentity_rejectsWithoutChanges', async () => {
    const { repository, cognito, staffRoles, register } = arrange(pendingUser);
    staffRoles.push({ id: 'role-2' });

    await expect(register()).rejects.toMatchObject({ status: 409 });

    expect(repository.save).not.toHaveBeenCalled();
    expect(cognito.adminDeleteUser).not.toHaveBeenCalled();
  });

  it.each([
    ['confirmed', {}, 'CONFIRMED', null, 'ya está registrado'],
    ['otherIdentity', { dniNumber: '1' }, null, null, 'otra cédula'],
    ['otherPhoneOwner', {}, null, { id: 'user-2' }, 'El teléfono ingresado'],
  ])(
    'execute_%sAccount_rejectsWithoutChanges',
    async (_case, changes, cognitoStatus, phoneOwner, message) => {
      const { repository, cognito, register } = arrange({
        ...pendingUser,
        ...changes,
      });
      cognito.adminGetUserStatus.mockResolvedValue(cognitoStatus);
      repository.findByPhone.mockResolvedValue(phoneOwner);

      await expect(register()).rejects.toMatchObject({
        status: 409,
        message: expect.stringContaining(message),
      });

      expect(repository.save).not.toHaveBeenCalled();
      expect(cognito.adminDeleteUser).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['newAccount', null, 1],
    ['pendingAccount', pendingUser, 0],
  ])(
    'execute_%sIdentityFailure_removesOnlyNewRows',
    async (_case, stored, removals) => {
      const { repository, cognito, register } = arrange(stored);
      cognito.adminCreateConfirmedUser.mockRejectedValue(new Error('down'));

      await expect(register()).rejects.toMatchObject({ status: 503 });

      expect(repository.deleteById).toHaveBeenCalledTimes(removals);
    },
  );

  it.each([
    ['duplicate', { code: '23505', detail: 'Key (phone)=(1)' }, 409],
    ['unexpected', { code: '08006' }, 500],
  ])(
    'execute_%sDatabaseError_skipsIdentity',
    async (_case, databaseError, status) => {
      const { repository, cognito, register } = arrange(null);
      repository.save.mockRejectedValue(databaseError);

      await expect(register()).rejects.toMatchObject({ status });

      expect(cognito.adminCreateConfirmedUser).not.toHaveBeenCalled();
    },
  );

  it('execute_roleAssignmentFailure_keepsRegistration', async () => {
    const { dataSource, register } = arrange(null);
    dataSource.query.mockRejectedValue(new Error('down'));

    await expect(register()).resolves.toMatchObject({ statusCode: 201 });
  });
});
