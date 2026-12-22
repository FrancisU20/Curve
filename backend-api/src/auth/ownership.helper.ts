import { ForbiddenException } from '@nestjs/common';
import { DatabaseAuthorizedRequest } from './authenticated-request';

export function isTenantAdmin(request: DatabaseAuthorizedRequest): boolean {
  return (request.user?.databaseRoles ?? []).includes('admin');
}

/**
 * Autoservicio: admin del tenant o dueño del recurso, nada más. Requiere que
 * el handler haya pasado por RolesGuard con @RequireTenantMember() (o
 * @Roles(...)) para que request.user.databaseId/databaseRoles estén
 * resueltos — si no, ambos vienen undefined y esto rechaza correctamente en
 * vez de fallar en silencio.
 */
export function assertSelfOrAdmin(
  request: DatabaseAuthorizedRequest,
  ownerUserId: string,
): void {
  if (isTenantAdmin(request)) return;
  if (request.user?.databaseId && request.user.databaseId === ownerUserId) {
    return;
  }
  throw new ForbiddenException('No tienes permiso sobre este recurso.');
}
