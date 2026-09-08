import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DatabaseAuthorizedRequest } from './authenticated-request';
import { ROLES_KEY } from './roles.decorator';
import { REQUIRE_TENANT_MEMBER_KEY } from './tenant-member.decorator';
import { TenantContextService } from './tenant-context.service';

const FORBIDDEN_MESSAGE = 'No tienes permisos para acceder a este recurso.';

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
    const requireMembership = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_TENANT_MEMBER_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles?.length && !requireMembership) return true;

    const request = context
      .switchToHttp()
      .getRequest<DatabaseAuthorizedRequest>();
    const email = request.user?.email;
    const tenantId = request.headers['x-tenant-id'] as string | undefined;

    if (!email || !tenantId) {
      throw new ForbiddenException(FORBIDDEN_MESSAGE);
    }

    const resolved = await this.tenantContext.resolve(email, tenantId);
    if (!resolved) {
      throw new ForbiddenException(FORBIDDEN_MESSAGE);
    }
    // @Roles(...) exige uno de esos roles; @RequireTenantMember() sin
    // @Roles() acepta cualquier rol resuelto — la propiedad del recurso se
    // valida aparte (ver ownership.helper.ts).
    if (
      requiredRoles?.length &&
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
