# Runbook: pase a producción del esquema multi-tenant + Aqua Triana

Guía operativa para el PR `dev → main` que lleva producción del esquema legado
(2 migraciones aplicadas) al esquema actual (~26 migraciones: fundación
multi-tenant, roles por tenant, planes con asignación por tipo, Curve Triana +
Aqua Pilates, planes maestro). Léela ANTES de mergear, tenla abierta durante el
deploy.

No es documentación permanente — es un runbook de un evento puntual. Bórrala o
archívala en `docs/archive/` una vez que el pase a producción quede estable y
verificado (unos días sin incidentes).

## 0. Antes de mergear

**Toma un snapshot manual de RDS.** Los automáticos duran 1 día
(`BackupRetentionPeriod: 1`, verificado 2026-09-14) — insuficiente si el
problema se detecta después. La instancia es compartida entre dev y prod
(`awseb-e-m4mbzxfaif-stack-awsebrdsdatabase-fuihzmnc5wpf`, distinto `DB_NAME`
por ambiente), así que el snapshot cubre AMBAS bases — no hay forma de
snapshotear solo prod.

```bash
aws rds create-db-snapshot \
  --profile curve --region us-east-2 \
  --db-instance-identifier awseb-e-m4mbzxfaif-stack-awsebrdsdatabase-fuihzmnc5wpf \
  --db-snapshot-identifier pre-multitenant-migration-$(date +%Y%m%d-%H%M)
```

Espera a que quede `available` antes de mergear:

```bash
aws rds describe-db-snapshots --profile curve --region us-east-2 \
  --db-snapshot-identifier pre-multitenant-migration-<timestamp> \
  --query 'DBSnapshots[0].Status'
```

Confirma también que `dev` está verde (`gh run list --workflow=deploy-dev.yml --limit 1`) —
las mismas migraciones ya corrieron ahí como no-op contra datos reales
equivalentes.

## 1. Qué va a pasar al mergear

El PR dispara `.github/workflows/deploy.yml` (stages ya existentes, sin
cambios de este trabajo): build+test → deploy CDK → smoke test → resumen.

El deploy de CDK actualiza el código del Lambda. Las migraciones **no corren
en el deploy de CDK** — corren en el primer cold start del Lambda después,
porque `migrationsRun: true` (`backend-api/src/database/database.module.ts`).
Eso significa: el smoke test de `deploy.yml` (que sí golpea la API real)
es lo que efectivamente dispara — y verifica — que las migraciones corrieron
bien.

TypeORM corre **todas las migraciones pendientes en una sola transacción**
por defecto (`transaction: "all"`, confirmado en
`node_modules/typeorm/migration/MigrationExecutor.js`). Postgres soporta DDL
transaccional, así que si CUALQUIER migración de la cadena falla, ALL se
revierten solas — la base queda exactamente como estaba antes del intento, sin
estado parcial. Esto cubre el escenario más probable de fallo sin que haya que
hacer nada manual.

## 2. Árbol de decisión durante/después del deploy

### 2.1 El deploy de CDK falla (stage "2. Deploy (CDK)")

CloudFormation revierte el stack solo. El Lambda sigue corriendo el código
anterior. No se requiere acción de rollback — revisa el log del job para la
causa y corrige en un commit nuevo.

Verificación:
```bash
aws cloudformation describe-stacks --profile curve --region us-east-2 \
  --stack-name CurvePilatesLambdaStack --query 'Stacks[0].StackStatus'
# Debe volver a UPDATE_ROLLBACK_COMPLETE / UPDATE_COMPLETE, no *_FAILED
```

### 2.2 El deploy de CDK tiene éxito pero el smoke test falla

Dos causas posibles — hay que distinguirlas antes de actuar:

**(a) Las migraciones fallaron en el cold start.** Por la transacción única
(sección 1), la base NO tiene cambios — confírmalo:

```bash
# Con las credenciales de curve-api-prod-secrets (Secrets Manager, nunca a mano)
psql -c "SELECT name, timestamp FROM migrations ORDER BY timestamp DESC LIMIT 5;"
```
Si la lista termina en `UseUsersPlansAsSalesSource1788282500000` (el estado
actual, sin ninguna de las nuevas), la base está intacta. **No hace falta
revertir nada en la base** — el problema es la migración en sí. Corrige el
código de la migración fallida en un commit nuevo y vuelve a mergear; el
Lambda reintentará migrar en el próximo cold start.

**(b) Las migraciones corrieron bien pero la app tiene un bug** (el smoke
test de login o el de contenido del bundle falla por otra razón). Ir a la
sección 2.3 — a partir de acá un rollback de código simple YA NO alcanza.

### 2.3 Las migraciones corrieron, pero algo se comporta mal (durante o después del deploy)

**Punto crítico: una vez que las migraciones corrieron, NO se puede
simplemente re-desplegar el Lambda anterior.** La primera migración de la
cadena (`CreateRolesPerTenant1788402000000`) elimina la columna
`users.role` que el código viejo lee directamente — el código viejo
rompería de inmediato contra el esquema nuevo. Lo mismo aplica en menor
medida a `plans.classes_count` (eliminada por
`AddTenancyAndTypeAllocationsToPlans1788403000000`). El código y el esquema
viajan juntos a partir de ahí.

Elegir según la gravedad:

**Opción A — Fix-forward (preferida siempre que el problema sea acotado).**
Si el bug es una lógica de aplicación puntual (no una corrupción de datos),
corrígelo en un commit nuevo y vuelve a mergear. Es más rápido y más seguro
que revertir esquema, porque no toca datos ya escritos por usuarias reales
en la ventana entre el deploy y el fix.

**Opción B — Revertir migraciones con `migration:revert`.** Deshace una
migración a la vez, en orden inverso, ejecutando su `down()`. Requiere
correrlo tantas veces como migraciones quieras deshacer:

```bash
cd backend-api
# credenciales de curve-api-prod-secrets exportadas como DB_HOST/PORT/USER/PASSWORD/NAME
# (mismo patrón que dev, nunca escritas a un archivo)
npm run migration:revert   # deshace la última aplicada
npm run migration:revert   # otra vez para la anterior, etc.
```

Limitaciones reales, no teóricas — varios `down()` de esta cadena rechazan
revertir si ya hay datos "nuevos" que se perderían (ej.
`AddSharedPoolPlanSupport1789360000000` lanza error si existen
`plan_type_allocations`/`users_plan_type_consumption` con
`exercise_type_id IS NULL` — planes maestro reales, de clientas que ya
compraron). Si eso pasa, el revert se detiene ahí — no reintentes forzando;
significa que hay datos de negocio reales dependientes de ese esquema y
borrarlos para poder revertir es una decisión de negocio, no técnica.

Después de revertir hasta el punto deseado, redeploy del Lambda con el
código correspondiente a ESE punto del historial (`git checkout <commit
anterior a la migración que dejaste aplicada> -- backend-api` o revertir el
merge commit completo si volviste al estado pre-PR).

**Opción C — Restaurar el snapshot (último recurso).** Solo si B no es
viable (demasiadas migraciones con guardas de seguridad activadas, o
corrupción de datos más allá de lo que el revert puede arreglar). Restaura
una instancia NUEVA desde el snapshot (RDS no permite restaurar "in-place"):

```bash
aws rds restore-db-instance-from-db-snapshot \
  --profile curve --region us-east-2 \
  --db-instance-identifier curve-restored-<fecha> \
  --db-snapshot-identifier pre-multitenant-migration-<timestamp>
```

Esto trae de vuelta AMBAS bases (dev y prod comparten instancia) al momento
del snapshot — dev perdería cualquier cambio posterior. Requiere además
repuntar `DB_HOST` en el secret de prod (`curve-api-prod-secrets`) a la
nueva instancia y redeploy del Lambda. Es la opción más lenta y de mayor
impacto — solo si A y B no alcanzan.

## 3. Verificación post-deploy (además del smoke test automático)

```bash
# roles resueltos para un login real
curl -X POST https://api.curvexperience.com/users/login \
  -H "Content-Type: application/json" -H "X-Tenant-Id: 00000000-0000-4000-8000-000000000001" \
  -d '{"email":"<cuenta de prueba>","password":"<...>"}'
# roles no debe venir vacío para una cuenta que antes sí tenía acceso

# Curve Triana + Aqua Pilates existen y están activos
psql -c "
  SELECT b.name, et.name, bet.is_active
  FROM branch_exercise_types bet
  JOIN branches b ON b.id = bet.branch_id
  JOIN exercise_types et ON et.id = bet.exercise_type_id
  WHERE b.name = 'Curve Triana';
"
```

## 4. Contexto para quien no vivió esta conversación

- Las ~24 migraciones pendientes (fundación multi-tenant, roles por tenant,
  `plans` → `plan_type_allocations`, borrado lógico generalizado, splits de
  tablas) ya existían en el repo antes de este trabajo, escritas con
  backfill cuidadoso sobre los datos reales de un solo tenant/sucursal/tipo
  (revisadas, no reescritas acá).
- Las dos migraciones nuevas
  (`1789385000000-SeedAquaPilatesAtTriana`,
  `1789390000000-ConvertLegacyPlansToMasterPlans`) sí se escribieron en esta
  sesión y se corrieron en vivo contra dev — no-op perfecto (mismos conteos
  antes/después en todas las tablas relevantes), confirmando que son
  idempotentes y seguras de repetir.
- Nadie corrió el historial completo de migraciones contra una copia real de
  producción antes de este PR — el snapshot del paso 0 es la red de
  seguridad para esa parte no probada.
