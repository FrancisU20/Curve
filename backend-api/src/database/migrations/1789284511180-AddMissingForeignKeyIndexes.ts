import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Columnas de llave foránea sin ningún índice que las cubra como columna
 * líder, detectadas en la auditoría del esquema. Dos de ellas están
 * confirmadas con evidencia real de consulta (no son solo teóricas):
 * client-statistics.service.ts y operations-statistics.service.ts filtran
 * user_tenant_roles y users_plans por tenant_id, y ninguno de los índices
 * existentes en esas tablas empieza por tenant_id.
 *
 * También repone (adaptado al modelo nuevo) el índice IDX_users_statistics
 * que CreateAdminStatisticsHistory creó sobre users(created_at, status,
 * role): Postgres lo eliminó en silencio cuando CreateRolesPerTenant borró
 * la columna users.role. El rol ahora vive en user_tenant_roles, así que el
 * reemplazo es un índice ahí, no en users.
 */
export class AddMissingForeignKeyIndexes1789284511180
  implements MigrationInterface
{
  name = 'AddMissingForeignKeyIndexes1789284511180';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Repone, sobre el modelo nuevo, el índice perdido al eliminar users.role.
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_user_tenant_roles_tenant"
      ON user_tenant_roles(tenant_id) WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_plans_tenant"
      ON users_plans(tenant_id) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_plans_granted_by"
      ON users_plans(granted_by_user_id) WHERE granted_by_user_id IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_plans_tenant"
      ON plans(tenant_id) WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_classes_user"
      ON users_classes(user_id) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_classes_users_plan"
      ON users_classes(users_plan_id) WHERE users_plan_id IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_payment_methods_tenant"
      ON payment_methods(tenant_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_file_asset_tenant"
      ON file_asset(tenant_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_nutritional_sheets_tenant"
      ON users_nutritional_sheets(tenant_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_nutritional_sheets_user"
      ON users_nutritional_sheets(user_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_users_nutritional_sheets_user"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_users_nutritional_sheets_tenant"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_file_asset_tenant"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_payment_methods_tenant"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_users_classes_users_plan"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_classes_user"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_plans_tenant"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_users_plans_granted_by"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_plans_tenant"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_user_tenant_roles_tenant"`,
    );
  }
}
