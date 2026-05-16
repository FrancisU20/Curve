-- Migración: eliminar status 'E' (Expirado) — reemplazar por 'C' (Completado)
-- Ejecutar una sola vez antes de desplegar la nueva versión del código y la lambda.

BEGIN;

UPDATE public.users_plans
SET status = 'C'
WHERE status = 'E';

UPDATE public.users_classes
SET status = 'C'
WHERE status = 'E';

-- Crear unique partial index para garantizar un solo plan activo por clienta.
-- Si ya existe, omitir con IF NOT EXISTS.
CREATE UNIQUE INDEX IF NOT EXISTS "UQ_one_active_plan_per_user"
  ON public.users_plans (user_id)
  WHERE status = 'A';

COMMIT;
