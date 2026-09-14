import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cierre de la Fase D del plan de mejoras: columnas de FK que son la
 * SEGUNDA columna de una unique compuesta (por eso no urgían, ya tenían
 * algo de cobertura) pero que en una consulta inversa ("todos los planes
 * que cubren este tipo de ejercicio", "todos los usuarios con este rol en
 * cualquier tenant") no tienen ningún índice con esa columna como líder.
 */
export class AddSecondaryForeignKeyIndexes1789350915661
  implements MigrationInterface
{
  name = 'AddSecondaryForeignKeyIndexes1789350915661';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_plan_type_allocations_exercise_type"
      ON plan_type_allocations(exercise_type_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_branch_exercise_types_exercise_type"
      ON branch_exercise_types(exercise_type_id) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_plan_type_consumption_exercise_type"
      ON users_plan_type_consumption(exercise_type_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_plans_plan"
      ON users_plans(plan_id) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_user_tenant_roles_role"
      ON user_tenant_roles(role_id) WHERE deleted_at IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_user_tenant_roles_role"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_plans_plan"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_users_plan_type_consumption_exercise_type"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_branch_exercise_types_exercise_type"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_plan_type_allocations_exercise_type"`,
    );
  }
}
