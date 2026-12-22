import { UserRepositoryPort } from '../../domain/ports/user.repository.port';
import { UpdateUserUseCase } from './update-user.use-case';

describe('UpdateUserUseCase', () => {
  it('execute_WithTenant_ReturnsTheRolesOfThatTenant', async () => {
    const repository: Partial<jest.Mocked<UserRepositoryPort>> = {
      findById: jest.fn((id: string, tenantId?: string) =>
        Promise.resolve({ id, roles: tenantId ? ['client'] : [] } as never),
      ),
      updateById: jest.fn().mockResolvedValue(undefined),
    };
    const useCase = new UpdateUserUseCase(repository as UserRepositoryPort);

    const updated = await useCase.execute(
      'user-1',
      { photo: 's3://bucket/photo.jpg' },
      'tenant-1',
    );

    expect(updated.data).toMatchObject({ roles: ['client'] });
  });

  it('execute_ProtectedFields_UpdatesOnlyTheProfile', async () => {
    const repository: Partial<jest.Mocked<UserRepositoryPort>> = {
      findById: jest.fn().mockResolvedValue({ id: 'user-1' }),
      updateById: jest.fn().mockResolvedValue(undefined),
    };
    const useCase = new UpdateUserUseCase(repository as UserRepositoryPort);
    const request = { name: 'Ana', id: 'another-user', status: 'I' };

    await useCase.execute('user-1', request);

    expect(repository.updateById).toHaveBeenCalledWith('user-1', {
      name: 'Ana',
    });
  });
});
