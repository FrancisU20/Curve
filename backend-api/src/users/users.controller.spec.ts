import { DatabaseAuthorizedRequest } from 'src/auth/authenticated-request';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  it.each([
    ['client', false],
    ['admin', true],
  ])(
    'update_RequestedBy%s_PassesWhetherEmailCanChange',
    async (role, canChangeEmail) => {
      const service = Object.assign({} as UsersService, { update: jest.fn() });
      const controller = new UsersController(service);
      const request = {
        tenantId: 'tenant-1',
        user: { databaseId: 'user-1', databaseRoles: [role] },
      } as DatabaseAuthorizedRequest;
      const changes = { email: 'new@test.dev' };

      await controller.update('user-1', changes, request);

      expect(service.update).toHaveBeenCalledWith(
        'user-1',
        changes,
        'tenant-1',
        canChangeEmail,
      );
    },
  );
});
