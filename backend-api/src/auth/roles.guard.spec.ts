import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { RolesGuard } from './roles.guard';

function context(user: Record<string, unknown>) {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as any;
}

describe('RolesGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const dataSource = { query: jest.fn() } as unknown as DataSource;
  const guard = new RolesGuard(reflector, dataSource);

  beforeEach(() => jest.clearAllMocks());

  it('allows a role confirmed in PostgreSQL', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['admin']);
    (dataSource.query as jest.Mock).mockResolvedValue([
      { id: 'admin-id', role: 'admin' },
    ]);
    const authenticatedUser = { email: 'admin@curve.test' };

    await expect(guard.canActivate(context(authenticatedUser))).resolves.toBe(
      true,
    );
    expect(authenticatedUser).toEqual({
      email: 'admin@curve.test',
      databaseId: 'admin-id',
      databaseRole: 'admin',
    });
  });

  it('rejects a non-admin even if the token requests the route', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['admin']);
    (dataSource.query as jest.Mock).mockResolvedValue([{ role: 'client' }]);

    await expect(
      guard.canActivate(context({ email: 'client@curve.test' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not query the database when no role is required', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);

    await expect(guard.canActivate(context({}))).resolves.toBe(true);
    expect(dataSource.query).not.toHaveBeenCalled();
  });
});
