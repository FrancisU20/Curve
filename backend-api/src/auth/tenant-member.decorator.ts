import { SetMetadata } from '@nestjs/common';

export const REQUIRE_TENANT_MEMBER_KEY = 'requireTenantMember';

/**
 * Exige sesión válida DENTRO del tenant (X-Tenant-Id resuelve a algún rol),
 * sin restringir a roles específicos — a diferencia de @Roles(), que exige
 * uno de una lista. Úsalo en endpoints de autoservicio (ver/editar el
 * propio perfil, los propios planes, las propias reservas) donde el chequeo
 * real es de propiedad (ver ownership.helper.ts), no de rol: cualquier
 * miembro del tenant puede intentarlo, la propiedad decide si puede
 * completarlo. No usar como sustituto de @Roles('admin') en endpoints que sí
 * deben restringirse por rol.
 */
export const RequireTenantMember = () =>
  SetMetadata(REQUIRE_TENANT_MEMBER_KEY, true);
