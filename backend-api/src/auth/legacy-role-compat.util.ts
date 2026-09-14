import { TenantContextService } from './tenant-context.service';

// ─── COMPAT TEMPORAL — borrar cuando las tiendas aprueben la versión nueva
// de la app y el tráfico de la versión vieja caiga a cero ────────────────
//
// La app que hoy está en App Store/Play Store lee `user.role` (string) del
// login, no `user.roles` (array) — y nunca manda el header X-Tenant-Id
// (no sabía de tenants). Sin este shim, el login del backend nuevo deja
// `user.role` undefined y esa app manda a todo el mundo a "no autorizado"
// (ver docs/PROD_MIGRATION_ROLLBACK.md para el contexto completo).
//
// Resolver directo contra el tenant piloto Curve es seguro PORQUE esa app
// vieja solo existió para ese tenant — nunca hubo otro mientras estuvo
// viva. No uses este mismo patrón para lógica nueva.
//
// Para borrar: quitar este archivo y las dos líneas que lo importan en
// login-user.use-case.ts y complete-new-password.use-case.ts (el campo
// `role` en la respuesta y su cálculo) — `roles` (array) se queda, esa es
// la fuente real de autorización de la app nueva.
const CURVE_TENANT_ID = '00000000-0000-4000-8000-000000000001';

export async function resolveLegacyRole(
  tenantContext: TenantContextService,
  email: string,
  alreadyResolvedRoles: string[] | undefined,
): Promise<string> {
  const roles = alreadyResolvedRoles?.length
    ? alreadyResolvedRoles
    : ((await tenantContext.resolve(email, CURVE_TENANT_ID))?.roles ?? []);
  if (roles.includes('admin')) return 'admin';
  return roles[0] ?? 'client';
}
