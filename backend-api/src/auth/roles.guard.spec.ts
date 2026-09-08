import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { TenantContextService } from './tenant-context.service';

function context(user: Record<string, unknown>, tenantId?: string) {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({
      getRequest: () => ({
        user,
        headers: tenantId ? { 'x-tenant-id': tenantId } : {},
      }),
    }),
  } as any;
}

describe('RolesGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const tenantContext = {
    resolve: jest.fn(),
  } as unknown as TenantContextService;
  const guard = new RolesGuard(reflector, tenantContext);

  beforeEach(() => jest.clearAllMocks());

  it('allows a role confirmed for the requested tenant', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['admin']);
    (tenantContext.resolve as jest.Mock).mockResolvedValue({
      userId: 'admin-id',
      roles: ['admin'],
    });
    const authenticatedUser = { email: 'admin@curve.test' };

    await expect(
      guard.canActivate(context(authenticatedUser, 'tenant-curve')),
    ).resolves.toBe(true);
    expect(authenticatedUser).toEqual({
      email: 'admin@curve.test',
      databaseId: 'admin-id',
      databaseRoles: ['admin'],
    });
    expect(tenantContext.resolve).toHaveBeenCalledWith(
      'admin@curve.test',
      'tenant-curve',
    );
  });

  it('allows a user with several roles in the tenant when one matches', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['admin']);
    (tenantContext.resolve as jest.Mock).mockResolvedValue({
      userId: 'user-id',
      roles: ['client', 'promoter', 'admin'],
    });

    await expect(
      guard.canActivate(context({ email: 'multi@curve.test' }, 'tenant-curve')),
    ).resolves.toBe(true);
  });

  it('rejects a non-admin even if the token requests the route', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['admin']);
    (tenantContext.resolve as jest.Mock).mockResolvedValue({
      userId: 'client-id',
      roles: ['client'],
    });

    await expect(
      guard.canActivate(
        context({ email: 'client@curve.test' }, 'tenant-curve'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a request with no relationship to the requested tenant', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['admin']);
    (tenantContext.resolve as jest.Mock).mockResolvedValue(null);

    await expect(
      guard.canActivate(
        context({ email: 'stranger@other.test' }, 'tenant-curve'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects when no X-Tenant-Id header is present', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['admin']);

    await expect(
      guard.canActivate(context({ email: 'admin@curve.test' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tenantContext.resolve).not.toHaveBeenCalled();
  });

  it('does not resolve tenant context when no role is required', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);

    await expect(guard.canActivate(context({}))).resolves.toBe(true);
    expect(tenantContext.resolve).not.toHaveBeenCalled();
  });
});
