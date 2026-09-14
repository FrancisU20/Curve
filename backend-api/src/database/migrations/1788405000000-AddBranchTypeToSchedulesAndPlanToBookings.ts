import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  CURVE_GALO_PLAZA_BRANCH_ID,
  TRADICIONAL_EXERCISE_TYPE_ID,
} from './1788400000000-CreateTenancyFoundation';

/**
 * Schedule pasa a pertenecer a una sucursal y a un tipo de ejercicio, con
 * una FK COMPUESTA hacia branch_exercise_types: a nivel de base de datos es
 * imposible crear un horario de un tipo que esa sucursal no tenga
 * registrado (el caso de uso además valida que esté activo, no solo
 * registrado — la FK no distingue is_active).
 *
 * UserClass gana users_plan_id: hasta ahora la reserva no sabía qué plan la
 * financió, se inferí­a "el plan activo del momento", ambiguo en cuanto un
 * usuario puede tener planes activos en más de un tenant. El backfill es de
 * mejor esfuerzo sobre datos históricos: vincula cada reserva al plan del
 * mismo usuario cuyo rango [plan_start, plan_end] cubre la fecha de
 * creación de la reserva; si hay más de una coincidencia (no debería, dado
 * el candado de un plan activo por vez) toma la más reciente, y si no hay
 * ninguna queda NULL — no hay forma confiable de adivinar mejor sobre datos
 * ambiguos ya existentes.
 */
export class AddBranchTypeToSchedulesAndPlanToBookings1788405000000
  implements MigrationInterface
{
  name = 'AddBranchTypeToSchedulesAndPlanToBookings1788405000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE schedules
        ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES branches(id) ON DELETE CASCADE,
        ADD COLUMN IF NOT EXISTS exercise_type_id uuid REFERENCES exercise_types(id) ON DELETE CASCADE
    `);
    await queryRunner.query(
      `
      UPDATE schedules
      SET branch_id = COALESCE(branch_id, $1),
          exercise_type_id = COALESCE(exercise_type_id, $2)
      `,
      [CURVE_GALO_PLAZA_BRANCH_ID, TRADICIONAL_EXERCISE_TYPE_ID],
    );
    await queryRunner.query(`
      ALTER TABLE schedules
        ALTER COLUMN branch_id SET NOT NULL,
        ALTER COLUMN exercise_type_id SET NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE schedules
        ADD CONSTRAINT "FK_schedules_branch_exercise_type"
        FOREIGN KEY (branch_id, exercise_type_id)
        REFERENCES branch_exercise_types(branch_id, exercise_type_id)
    `);

    await queryRunner.query(`
      ALTER TABLE users_classes
        ADD COLUMN IF NOT EXISTS users_plan_id uuid REFERENCES users_plans(id) ON DELETE SET NULL
    `);
    await queryRunner.query(`
      UPDATE users_classes uc
      SET users_plan_id = sub.plan_id
      FROM (
        SELECT DISTINCT ON (uc2.id) uc2.id AS booking_id, up.id AS plan_id
        FROM users_classes uc2
        JOIN users_plans up
          ON up.user_id = uc2.user_id
         AND up.plan_start <= uc2.created_at::date
         AND up.plan_end >= uc2.created_at::date
        ORDER BY uc2.id, up.created_at DESC
      ) sub
      WHERE sub.booking_id = uc.id AND uc.users_plan_id IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE users_classes DROP COLUMN IF EXISTS users_plan_id`,
    );
    await queryRunner.query(`
      ALTER TABLE schedules
        DROP CONSTRAINT IF EXISTS "FK_schedules_branch_exercise_type"
    `);
    await queryRunner.query(`
      ALTER TABLE schedules
        DROP COLUMN IF EXISTS exercise_type_id,
        DROP COLUMN IF EXISTS branch_id
    `);
  }
}
