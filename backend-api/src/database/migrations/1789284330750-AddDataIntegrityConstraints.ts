import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Dos huecos de integridad detectados en la auditoría del esquema:
 *
 * 1. plans.status, users_plans.status, users_classes.status (char(1)) y
 *    users.gender no tenían ningún CHECK — nada en la base impedía un
 *    UPDATE directo con un valor fuera del enum de la aplicación.
 * 2. plans no tenía unicidad de (tenant_id, name): dos planes con el mismo
 *    nombre en el mismo tenant eran válidos para la base.
 *
 * Si ya existen planes duplicados (mismo tenant, mismo nombre, no borrados)
 * la migración falla explícitamente en vez de fusionar/renombrar en
 * silencio — resolver cuál de los duplicados conservar es una decisión de
 * negocio, no algo que esta migración deba adivinar.
 */
export class AddDataIntegrityConstraints1789284330750
  implements MigrationInterface
{
  name = 'AddDataIntegrityConstraints1789284330750';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const duplicates = await queryRunner.query(`
      SELECT tenant_id, name, COUNT(*) AS count
      FROM plans
      WHERE deleted_at IS NULL
      GROUP BY tenant_id, name
      HAVING COUNT(*) > 1
    `);
    if (duplicates.length > 0) {
      throw new Error(
        `No se puede crear UQ_plans_tenant_name: existen planes con el mismo nombre en el mismo tenant sin borrar. Resuélvelos manualmente antes de reintentar esta migración: ${JSON.stringify(duplicates)}`,
      );
    }
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_plans_tenant_name"
      ON plans(tenant_id, name) WHERE deleted_at IS NULL
    `);

    await this.addCheckIfMissing(
      queryRunner,
      'CK_plans_status',
      `ALTER TABLE plans ADD CONSTRAINT "CK_plans_status" CHECK (status IN ('A', 'I'))`,
    );
    await this.addCheckIfMissing(
      queryRunner,
      'CK_users_plans_status',
      `ALTER TABLE users_plans ADD CONSTRAINT "CK_users_plans_status" CHECK (status IN ('A', 'I', 'C'))`,
    );
    await this.addCheckIfMissing(
      queryRunner,
      'CK_users_classes_status',
      `ALTER TABLE users_classes ADD CONSTRAINT "CK_users_classes_status" CHECK (status IN ('A', 'C', 'X'))`,
    );
    await this.addCheckIfMissing(
      queryRunner,
      'CK_users_gender',
      // M/F/X: mismo conjunto de valores que envía el registro del frontend
      // (app/(auth)/register/index.tsx) — 'X' es "prefiero no contestar".
      `ALTER TABLE users ADD CONSTRAINT "CK_users_gender" CHECK (gender IN ('M', 'F', 'X'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE users DROP CONSTRAINT IF EXISTS "CK_users_gender"`,
    );
    await queryRunner.query(
      `ALTER TABLE users_classes DROP CONSTRAINT IF EXISTS "CK_users_classes_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE users_plans DROP CONSTRAINT IF EXISTS "CK_users_plans_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE plans DROP CONSTRAINT IF EXISTS "CK_plans_status"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_plans_tenant_name"`);
  }

  // Postgres no soporta ADD CONSTRAINT IF NOT EXISTS para CHECK; se busca en
  // pg_constraint primero para que la migración sea repetible.
  private async addCheckIfMissing(
    queryRunner: QueryRunner,
    constraintName: string,
    addConstraintSql: string,
  ): Promise<void> {
    const existing = await queryRunner.query(
      `SELECT 1 FROM pg_constraint WHERE conname = $1`,
      [constraintName],
    );
    if (existing.length === 0) {
      await queryRunner.query(addConstraintSql);
    }
  }
}
