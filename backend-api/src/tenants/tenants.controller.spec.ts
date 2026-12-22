import { ROLES_KEY } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { TenantsController } from './tenants.controller';

describe('TenantsController', () => {
  it.each(['create', 'findAll'] as const)(
    '%s_TenantRoles_AreNotEnough',
    (handler) => {
      expect(
        Reflect.getMetadata(ROLES_KEY, TenantsController.prototype[handler]),
      ).toEqual(['platform_admin']);
      expect(
        Reflect.getMetadata('__guards__', TenantsController.prototype[handler]),
      ).toEqual([RolesGuard]);
    },
  );
});
