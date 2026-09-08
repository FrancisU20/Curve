// Este build de la app está fijo a un único tenant (Opción B: cada empresa
// tiene su propia app/build, no una app compartida con selector). El backend
// es compartido entre tenants; este valor es lo único que declara "para qué
// empresa está hablando" esta instalación — se envía en cada request via el
// header X-Tenant-Id (ver services/api.ts). Vive en un solo lugar para que
// clonar este proyecto a un tenant nuevo sea cambiar una sola constante.
//
// OJO: debe ser el UUID real de la fila en `tenants` (no el código legible
// 'curve') — el backend compara tenant_id contra ese UUID en cada filtro.
// Este valor coincide con CURVE_TENANT_ID sembrado en
// backend-api/src/database/migrations/1788400000000-CreateTenancyFoundation.ts.
// || (no ??): ver la nota en services/api.ts — un build de Expo puede
// inlinear la variable como "" en vez de dejarla undefined, y ?? no cae al
// fallback con "".
export const TENANT_ID =
  process.env.EXPO_PUBLIC_TENANT_ID || '00000000-0000-4000-8000-000000000001';

// Solo para contextos que no pueden pedirle el nombre a la API en tiempo de
// build (ej. app/+html.tsx, que Expo renderiza estáticamente al exportar,
// sin red disponible) — el resto de la app usa tenantService.getCurrent().
export const TENANT_NAME = process.env.EXPO_PUBLIC_TENANT_NAME || 'Curve Pilates';
