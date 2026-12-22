#!/usr/bin/env node
/**
 * Sincroniza dev con una copia ANONIMIZADA de los datos transaccionales de
 * producción. La conexión a prod es estrictamente de solo lectura (nunca se
 * ejecuta un INSERT/UPDATE/DELETE contra ella).
 *
 * Reemplaza en dev (se borra y se recarga): users (salvo las cuentas
 * preservadas en PRESERVED_EMAILS), plans, plan_type_allocations,
 * users_plans, users_plan_type_consumption, classes, schedules,
 * users_classes, users_nutritional_sheets.
 *
 * Conserva sin tocar: tenants, branches, exercise_types, roles,
 * branch_exercise_types, payment_methods, y las cuentas preservadas con sus
 * roles.
 *
 * No copia fotos ni fichas nutricionales reales — todas las filas
 * anonimizadas usan un placeholder compartido para fotos y se genera una
 * ficha nutricional con valores aleatorios (no derivados de la persona
 * real) para ~75% de las usuarias, respetando la forma que usa el frontend
 * actual (src/types/index.ts → NutritionalData).
 *
 * Uso: cd backend-api && PRESERVED_EMAILS=<correos separados por coma> node scripts/sync-dev-from-prod.js
 */

const { execFileSync } = require('child_process');
const { Client } = require('pg');

const CURVE_TENANT_ID = '00000000-0000-4000-8000-000000000001';
const CURVE_GALO_PLAZA_BRANCH_ID = '00000000-0000-4000-8000-000000000002';
const TRADICIONAL_EXERCISE_TYPE_ID = '00000000-0000-4000-8000-000000000003';
const PLACEHOLDER_PHOTO = 's3://curvepilates-bucket/synthetic/placeholder.png';
const PRESERVED_EMAILS = (process.env.PRESERVED_EMAILS ?? '')
  .split(',')
  .map((email) => email.trim())
  .filter(Boolean);
if (!PRESERVED_EMAILS.length) {
  throw new Error('PRESERVED_EMAILS is required: comma-separated accounts to keep in dev');
}
const NUTRITIONAL_SHEET_RATIO = 0.75;

function getSecret(secretId) {
  const raw = execFileSync(
    'aws',
    [
      'secretsmanager', 'get-secret-value',
      '--profile', 'curve', '--region', 'us-east-2',
      '--secret-id', secretId, '--query', 'SecretString', '--output', 'text',
    ],
    { encoding: 'utf8' },
  );
  return JSON.parse(raw);
}

function pgClientFromSecret(secret) {
  return new Client({
    host: secret.DB_HOST,
    port: +secret.DB_PORT,
    user: secret.DB_USER,
    password: secret.DB_PASSWORD,
    database: secret.DB_NAME,
    ssl: { rejectUnauthorized: false },
  });
}

// ─── Anonimización determinística ──────────────────────────────────────────

function buildAnonMap(users) {
  const map = new Map();
  users.forEach((u, i) => {
    const n = i + 1;
    map.set(u.id, {
      name: `Clienta${n}`,
      lastname: `Prueba${n}`,
      email: `clienta${n}@test.curve.dev`,
      dniNumber: `TEST${String(n).padStart(6, '0')}`,
      phone: `09${String(n).padStart(8, '0')}`,
    });
  });
  return map;
}

// ─── Ficha nutricional sintética (forma actual del frontend) ──────────────

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function randomBool(pTrue = 0.5) {
  return Math.random() < pTrue;
}

function generateNutritionalData(anon, u) {
  const isFemale = u.gender === 'F';
  const age = Math.max(18, new Date().getFullYear() - new Date(u.birthdate).getFullYear());
  return {
    personalInformation: {
      completeName: `${anon.name} ${anon.lastname}`,
      birthDate: u.birthdate instanceof Date ? u.birthdate.toISOString().slice(0, 10) : u.birthdate,
      age: String(age),
      gender: u.gender,
      maritalStatus: randomChoice(['Soltera', 'Casada', 'Divorciada', 'Unión libre']),
      address: 'Dirección de prueba (dato sintético)',
      occupation: randomChoice(['Empleada', 'Independiente', 'Estudiante', 'Comerciante']),
      phone: anon.phone,
      email: anon.email,
    },
    eatingHabits: {
      numberOfMeals: randomInt(3, 6),
      medicationAllergy: randomBool(0.15) ? 'Penicilina (dato sintético)' : 'Ninguna',
      usesSupplements: randomBool(0.3),
      supplementDetail: '',
      consumesAlcohol: randomBool(0.3),
      alcoholDetail: '',
      smokes: randomBool(0.1),
      smokesDetail: '',
      isPregnant: isFemale ? randomBool(0.05) : false,
      pregnancyWeeks: 0,
      hasPhysicalInjuries: randomBool(0.15),
      injuriesDetail: '',
      physicaActivityDetail: randomChoice(['Sedentaria', 'Moderada', 'Activa']),
      otherDetails: '',
    },
    diseasesInformation: {
      hasDiabetes: randomBool(0.05),
      hasDyslipidemias: randomBool(0.08),
      hasObesity: randomBool(0.1),
      hasHypertension: randomBool(0.08),
      hasCancer: randomBool(0.02),
      hasThyroidIssues: randomBool(0.06),
      otherDiseases: '',
    },
    anthropometricData: {
      weight: randomInt(50, 95),
      height: randomInt(150, 180),
      neckCircumference: randomInt(28, 40),
      waistCircumference: randomInt(60, 100),
      hipCircumference: randomInt(85, 115),
    },
  };
}

async function main() {
  console.log('Leyendo credenciales de Secrets Manager...');
  const prodSecret = getSecret('curve-api-prod-secrets');
  const devSecret = getSecret('curve-api-dev-secrets');

  const prod = pgClientFromSecret(prodSecret);
  const dev = pgClientFromSecret(devSecret);
  await prod.connect();
  await dev.connect();
  console.log('Conectado a prod (solo lectura) y a dev.');

  try {
    console.log('Resolviendo ids de las cuentas preservadas en dev...');
    const preservedRows = await dev.query(
      'SELECT id, email FROM users WHERE email = ANY($1)',
      [PRESERVED_EMAILS],
    );
    const preservedIds = new Set(preservedRows.rows.map((r) => r.id));
    console.log('Cuentas preservadas:', JSON.stringify(preservedRows.rows));

    console.log('Leyendo datos de producción (solo SELECT)...');
    const allUsers = (await prod.query('SELECT * FROM users')).rows;
    const plans = (await prod.query('SELECT * FROM plans')).rows;
    const allUsersPlans = (await prod.query('SELECT * FROM users_plans')).rows;
    const schedules = (await prod.query('SELECT * FROM schedules')).rows;
    const classes = (await prod.query('SELECT * FROM classes')).rows;
    const allUsersClasses = (await prod.query('SELECT * FROM users_classes')).rows;

    // Si por coincidencia de historia (dev se originó como copia de prod) un
    // id de prod choca con el id de una cuenta preservada en dev, esa
    // persona real se excluye de la migración por completo — no tiene
    // sentido atribuirle su historial real a la cuenta de prueba.
    const users = allUsers.filter((u) => !preservedIds.has(u.id));
    const usersPlans = allUsersPlans.filter((up) => !preservedIds.has(up.user_id));
    const usersClasses = allUsersClasses.filter((uc) => !preservedIds.has(uc.user_id));
    const skipped = allUsers.length - users.length;
    if (skipped) console.log(`Excluidas ${skipped} fila(s) de users por chocar con una cuenta preservada.`);

    console.log(
      `Leídos de prod: ${users.length} users, ${plans.length} plans, ` +
        `${usersPlans.length} users_plans, ${schedules.length} schedules, ` +
        `${classes.length} classes, ${usersClasses.length} users_classes.`,
    );

    const anonMap = buildAnonMap(users);

    await dev.query('BEGIN');

    console.log('Borrando datos transaccionales existentes en dev...');
    await dev.query('DELETE FROM users_plan_type_consumption');
    await dev.query('DELETE FROM users_classes');
    await dev.query('DELETE FROM users_plans');
    await dev.query('DELETE FROM plan_type_allocations');
    await dev.query('DELETE FROM classes');
    await dev.query('DELETE FROM schedules');
    await dev.query('DELETE FROM plans');
    await dev.query('DELETE FROM users_nutritional_sheets');
    await dev.query(
      `DELETE FROM user_tenant_roles WHERE user_id IN (SELECT id FROM users WHERE email <> ALL($1))`,
      [PRESERVED_EMAILS],
    );
    await dev.query('DELETE FROM users WHERE email <> ALL($1)', [PRESERVED_EMAILS]);

    console.log('Insertando catálogo de planes...');
    for (const p of plans) {
      await dev.query(
        `INSERT INTO plans (id, tenant_id, name, description, base_price, price_per_class, classes_validity_period, status, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'A',$8,$9)`,
        [p.id, CURVE_TENANT_ID, p.name, p.description, p.base_price, p.price_per_class, p.classes_validity_period, p.created_at, p.updated_at],
      );
      await dev.query(
        `INSERT INTO plan_type_allocations (plan_id, exercise_type_id, classes_count) VALUES ($1,$2,$3)`,
        [p.id, TRADICIONAL_EXERCISE_TYPE_ID, p.classes_count],
      );
    }

    console.log('Insertando usuarias anonimizadas...');
    const roleRows = (await dev.query('SELECT id, code FROM roles')).rows;
    const roleIdByCode = new Map(roleRows.map((r) => [r.code, r.id]));
    for (const u of users) {
      const anon = anonMap.get(u.id);
      await dev.query(
        `INSERT INTO users (id, dni_number, name, lastname, birthdate, phone, gender, photo, email, status, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [u.id, anon.dniNumber, anon.name, anon.lastname, u.birthdate, anon.phone, u.gender, PLACEHOLDER_PHOTO, anon.email, u.status, u.created_at, u.updated_at],
      );
      const roleId = roleIdByCode.get(u.role) ?? roleIdByCode.get('client');
      await dev.query(
        `INSERT INTO user_tenant_roles (user_id, tenant_id, role_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
        [u.id, CURVE_TENANT_ID, roleId],
      );
    }

    console.log('Insertando horarios...');
    for (const s of schedules) {
      await dev.query(
        `INSERT INTO schedules (id, branch_id, exercise_type_id, day_category, start_hour, end_hour, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [s.id, CURVE_GALO_PLAZA_BRANCH_ID, TRADICIONAL_EXERCISE_TYPE_ID, s.day_category, s.start_hour, s.end_hour, s.created_at, s.updated_at],
      );
    }

    console.log('Insertando clases...');
    for (const c of classes) {
      await dev.query(
        `INSERT INTO classes (id, schedule_id, available_classes, class_date, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [c.id, c.schedule_id, c.available_classes, c.class_date, c.created_at, c.updated_at],
      );
    }

    console.log('Insertando planes de usuarias y consumo por tipo...');
    const planById = new Map(plans.map((p) => [p.id, p]));
    for (const up of usersPlans) {
      await dev.query(
        `INSERT INTO users_plans (id, user_id, plan_id, tenant_id, plan_start, plan_end, status, origin, payment_photo, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'PAID',$8,$9,$10)`,
        [up.id, up.user_id, up.plan_id, CURVE_TENANT_ID, up.plan_start, up.plan_end, up.status, PLACEHOLDER_PHOTO, up.created_at, up.updated_at],
      );
      const plan = planById.get(up.plan_id);
      await dev.query(
        `INSERT INTO users_plan_type_consumption (users_plan_id, exercise_type_id, allocated_classes, scheduled_classes)
         VALUES ($1,$2,$3,$4)`,
        [up.id, TRADICIONAL_EXERCISE_TYPE_ID, plan ? plan.classes_count : up.scheduled_classes, up.scheduled_classes],
      );
    }

    console.log('Insertando reservas (con backfill de mejor esfuerzo de users_plan_id)...');
    const plansByUser = new Map();
    for (const up of usersPlans) {
      if (!plansByUser.has(up.user_id)) plansByUser.set(up.user_id, []);
      plansByUser.get(up.user_id).push(up);
    }
    let matched = 0;
    for (const uc of usersClasses) {
      const candidates = plansByUser.get(uc.user_id) || [];
      const createdDate = uc.created_at.toISOString().slice(0, 10);
      const match = candidates.find((up) => {
        const start = up.plan_start.toISOString().slice(0, 10);
        const end = up.plan_end.toISOString().slice(0, 10);
        return start <= createdDate && createdDate <= end;
      });
      if (match) matched++;
      await dev.query(
        `INSERT INTO users_classes (id, user_id, class_id, users_plan_id, status, attendance_status, attendance_marked_at, attendance_marked_by, cancelled_at, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          uc.id, uc.user_id, uc.class_id, match ? match.id : null, uc.status,
          uc.attendance_status || 'UNKNOWN', uc.attendance_marked_at, uc.attendance_marked_by,
          uc.cancelled_at, uc.created_at, uc.updated_at,
        ],
      );
    }
    console.log(`Reservas: ${matched}/${usersClasses.length} vinculadas a un plan de usuaria.`);

    console.log('Generando fichas nutricionales sintéticas...');
    const shuffled = [...users].sort(() => Math.random() - 0.5);
    const withSheet = shuffled.slice(0, Math.round(users.length * NUTRITIONAL_SHEET_RATIO));
    for (const u of withSheet) {
      const anon = anonMap.get(u.id);
      const data = generateNutritionalData(anon, u);
      await dev.query(
        `INSERT INTO users_nutritional_sheets (user_id, tenant_id, user_nutritional_data, created_at, updated_at)
         VALUES ($1,$2,$3, now(), now())`,
        [u.id, CURVE_TENANT_ID, JSON.stringify(data)],
      );
    }
    console.log(`Fichas nutricionales sintéticas: ${withSheet.length}.`);

    await dev.query('COMMIT');
    console.log('COMMIT ok.');

    const counts = {};
    for (const t of ['users', 'plans', 'users_plans', 'classes', 'schedules', 'users_classes', 'users_nutritional_sheets']) {
      const r = await dev.query(`SELECT COUNT(*) FROM "${t}"`);
      counts[t] = r.rows[0].count;
    }
    console.log('Conteos finales en dev:', JSON.stringify(counts, null, 2));
  } catch (e) {
    console.error('ERROR — haciendo ROLLBACK en dev:', e);
    await dev.query('ROLLBACK');
    throw e;
  } finally {
    await prod.end();
    await dev.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
