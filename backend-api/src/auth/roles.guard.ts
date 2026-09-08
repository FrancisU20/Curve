import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DatabaseAuthorizedRequest } from './authenticated-request';
import { ROLES_KEY } from './roles.decorator';
import { TenantContextService } from './tenant-context.service';

const FORBIDDEN_MESSAGE =
  'No tienes permisos para acceder a este recurso administrativo.';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tenantContext: TenantContextService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles?.length) return true;

    const request = context
      .switchToHttp()
      .getRequest<DatabaseAuthorizedRequest>();
    const email = request.user?.email;
    const tenantId = request.headers['x-tenant-id'] as string | undefined;

    if (!email || !tenantId) {
      throw new ForbiddenException(FORBIDDEN_MESSAGE);
    }

    const resolved = await this.tenantContext.resolve(email, tenantId);
    if (
      !resolved ||
      !resolved.roles.some((role) => requiredRoles.includes(role))
    ) {
      throw new ForbiddenException(FORBIDDEN_MESSAGE);
    }

    request.tenantId = tenantId;
    request.user.databaseId = resolved.userId;
    request.user.databaseRoles = resolved.roles;

    return true;
  }
}
