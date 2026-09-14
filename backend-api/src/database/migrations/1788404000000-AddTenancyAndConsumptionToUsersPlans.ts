import { MigrationInterface, QueryRunner } from 'typeorm';
import { TRADICIONAL_EXERCISE_TYPE_ID } from './1788400000000-CreateTenancyFoundation';

/**
 * UsersPlan gana tenant (denormalizado desde su plan), origen (pagado vs.
 * regalado) y borrado lógico. scheduled_classes (entero único) se reemplaza
 * por users_plan_type_consumption: una fila por tipo, con el cupo asignado
 * FOTOGRAFIADO al momento de la compra (no releído de plan_type_allocations
 * en caliente, para que editar el plan después no altere retroactivamente
 * compras ya hechas). El candado de "un plan activo" deja de ser global y
 * pasa a ser por (usuario, tenant).
 */
export class AddTenancyAndConsumptionToUsersPlans1788404000000
  implements MigrationInterface
{
  name = 'AddTenancyAndConsumptionToUsersPlans1788404000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users_plans
        ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
        ADD COLUMN IF NOT EXISTS origin varchar(20) NOT NULL DEFAULT 'PAID',
        ADD COLUMN IF NOT EXISTS granted_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS deleted_at timestamptz
    `);
    await queryRunner.query(`
      UPDATE users_plans up
      SET tenant_id = p.tenant_id
      FROM plans p
      WHERE p.id = up.plan_id AND up.tenant_id IS NULL
    `);
    await queryRunner.query(
      `ALTER TABLE users_plans ALTER COLUMN tenant_id SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE users_plans ALTER COLUMN payment_photo DROP NOT NULL`,
    );
    await queryRunner.query(`
      ALTER TABLE users_plans
        ADD CONSTRAINT "CK_users_plans_paid_requires_photo"
        CHECK (origin <> 'PAID' OR payment_photo IS NOT NULL)
    `);

    // Reemplaza el candado global por uno por (usuario, tenant).
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_one_active_plan_per_user"`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_one_active_plan_per_user_tenant"
      ON users_plans(user_id, tenant_id)
      WHERE status = 'A' AND deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS users_plan_type_consumption (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        users_plan_id uuid NOT NULL REFERENCES users_plans(id) ON DELETE CASCADE,
        exercise_type_id uuid NOT NULL REFERENCES exercise_types(id) ON DELETE CASCADE,
        allocated_classes int NOT NULL,
        scheduled_classes int NOT NULL DEFAULT 0,
        CONSTRAINT "UQ_users_plan_type_consumption" UNIQUE (users_plan_id, exercise_type_id)
      )
    `);

    // Backfill: cada UsersPlan existente es 100% tradicional; el cupo
    // asignado se fotografía desde plan_type_allocations tal como está hoy.
    await queryRunner.query(
      `
      INSERT INTO users_plan_type_consumption
        (users_plan_id, exercise_type_id, allocated_classes, scheduled_classes)
      SELECT up.id, $1, COALESCE(pta.classes_count, 0), COALESCE(up.scheduled_classes, 0)
      FROM users_plans up
      LEFT JOIN plan_type_allocations pta
        ON pta.plan_id = up.plan_id AND pta.exercise_type_id = $1
      ON CONFLICT (users_plan_id, exercise_type_id) DO NOTHING
      `,
      [TRADICIONAL_EXERCISE_TYPE_ID],
    );

    await queryRunner.query(
      `ALTER TABLE users_plans DROP COLUMN IF EXISTS scheduled_classes`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE users_plans ADD COLUMN IF NOT EXISTS scheduled_classes int NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(`
      UPDATE users_plans up
      SET scheduled_classes = sub.total
      FROM (
        SELECT users_plan_id, SUM(scheduled_classes) AS total
        FROM users_plan_type_consumption
        GROUP BY users_plan_id
      ) sub
      WHERE sub.users_plan_id = up.id
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS users_plan_type_consumption`);

    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_one_active_plan_per_user_tenant"`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_one_active_plan_per_user"
      ON users_plans(user_id) WHERE status = 'A'
    `);

    await queryRunner.query(`
      ALTER TABLE users_plans
        DROP CONSTRAINT IF EXISTS "CK_users_plans_paid_requires_photo"
    `);
    // Downgrade: cualquier fila sin comprobante (planes regalados) recibe un
    // valor vacío para poder restaurar la restricción NOT NULL original.
    await queryRunner.query(`
      UPDATE users_plans SET payment_photo = '' WHERE payment_photo IS NULL
    `);
    await queryRunner.query(
      `ALTER TABLE users_plans ALTER COLUMN payment_photo SET NOT NULL`,
    );

    await queryRunner.query(`
      ALTER TABLE users_plans
        DROP COLUMN IF EXISTS deleted_at,
        DROP COLUMN IF EXISTS granted_by_user_id,
        DROP COLUMN IF EXISTS origin,
        DROP COLUMN IF EXISTS tenant_id
    `);
  }
}
