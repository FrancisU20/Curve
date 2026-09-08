import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  CURVE_TENANT_ID,
  TRADICIONAL_EXERCISE_TYPE_ID,
} from './1788400000000-CreateTenancyFoundation';

/**
 * Plan pasa a pertenecer a un tenant, gana ciclo de vida (status) y borrado
 * lógico, y sus cupos dejan de ser un entero único (classes_count) para
 * volverse una fila por tipo de ejercicio en plan_type_allocations — el
 * "tipo" del plan (tradicional/aqua/mix) se deriva de cuántas filas tiene,
 * no se guarda aparte.
 */
export class AddTenancyAndTypeAllocationsToPlans1788403000000
  implements MigrationInterface
{
  name = 'AddTenancyAndTypeAllocationsToPlans1788403000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE plans
        ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
        ADD COLUMN IF NOT EXISTS status char(1) NOT NULL DEFAULT 'A',
        ADD COLUMN IF NOT EXISTS deleted_at timestamptz
    `);
    await queryRunner.query(
      `UPDATE plans SET tenant_id = $1 WHERE tenant_id IS NULL`,
      [CURVE_TENANT_ID],
    );
    await queryRunner.query(
      `ALTER TABLE plans ALTER COLUMN tenant_id SET NOT NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS plan_type_allocations (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        plan_id uuid NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
        exercise_type_id uuid NOT NULL REFERENCES exercise_types(id) ON DELETE CASCADE,
        classes_count int NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_plan_type_allocation" UNIQUE (plan_id, exercise_type_id)
      )
    `);

    // Backfill: cada plan existente hoy es 100% tradicional.
    await queryRunner.query(
      `
      INSERT INTO plan_type_allocations (plan_id, exercise_type_id, classes_count)
      SELECT id, $1, COALESCE(classes_count, 0)
      FROM plans
      ON CONFLICT (plan_id, exercise_type_id) DO NOTHING
      `,
      [TRADICIONAL_EXERCISE_TYPE_ID],
    );

    await queryRunner.query(
      `ALTER TABLE plans DROP COLUMN IF EXISTS classes_count`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE plans ADD COLUMN IF NOT EXISTS classes_count int`,
    );
    // Restaura classes_count sumando los cupos de todos los tipos del plan
    // (pérdida de fidelidad aceptable para un downgrade: un plan mix vuelve
    // a un solo número, tal como funcionaba antes de esta migración).
    await queryRunner.query(`
      UPDATE plans p
      SET classes_count = sub.total
      FROM (
        SELECT plan_id, SUM(classes_count) AS total
        FROM plan_type_allocations
        GROUP BY plan_id
      ) sub
      WHERE sub.plan_id = p.id
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS plan_type_allocations`);
    await queryRunner.query(`
      ALTER TABLE plans
        DROP COLUMN IF EXISTS deleted_at,
        DROP COLUMN IF EXISTS status,
        DROP COLUMN IF EXISTS tenant_id
    `);
  }
}
