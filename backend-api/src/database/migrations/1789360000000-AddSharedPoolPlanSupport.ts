import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Soporte para "plan maestro": un plan cuyos cupos son un pool compartido
 * entre cualquier tipo de ejercicio, en vez de cupos fijos por tipo
 * (tradicional/mix/aqua no cambian — siguen siendo filas con
 * exercise_type_id no nulo, una por tipo).
 *
 * Se modela reusando plan_type_allocations / users_plan_type_consumption:
 * exercise_type_id ahora admite NULL, que significa "cualquier tipo". Un
 * índice único parcial garantiza como máximo una fila comodín por plan (o
 * por compra) — la regla de que un plan maestro no se mezcle con cupos por
 * tipo específico se valida en la aplicación, no aquí, porque requeriría un
 * trigger para comparar contra las demás filas del mismo plan.
 */
export class AddSharedPoolPlanSupport1789360000000
  implements MigrationInterface
{
  name = 'AddSharedPoolPlanSupport1789360000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE plan_type_allocations ALTER COLUMN exercise_type_id DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE users_plan_type_consumption ALTER COLUMN exercise_type_id DROP NOT NULL`,
    );

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_plan_type_allocation_wildcard"
      ON plan_type_allocations(plan_id) WHERE exercise_type_id IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_plan_type_consumption_wildcard"
      ON users_plan_type_consumption(users_plan_id) WHERE exercise_type_id IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_users_plan_type_consumption_wildcard"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_plan_type_allocation_wildcard"`,
    );

    const orphanAllocations = await queryRunner.query(
      `SELECT 1 FROM plan_type_allocations WHERE exercise_type_id IS NULL LIMIT 1`,
    );
    if (orphanAllocations.length > 0) {
      throw new Error(
        'No se puede revertir: existen plan_type_allocations con exercise_type_id NULL (planes maestro). Elimínalas antes de revertir esta migración.',
      );
    }
    const orphanConsumption = await queryRunner.query(
      `SELECT 1 FROM users_plan_type_consumption WHERE exercise_type_id IS NULL LIMIT 1`,
    );
    if (orphanConsumption.length > 0) {
      throw new Error(
        'No se puede revertir: existen users_plan_type_consumption con exercise_type_id NULL (compras de planes maestro). Elimínalas antes de revertir esta migración.',
      );
    }

    await queryRunner.query(
      `ALTER TABLE users_plan_type_consumption ALTER COLUMN exercise_type_id SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE plan_type_allocations ALTER COLUMN exercise_type_id SET NOT NULL`,
    );
  }
}
