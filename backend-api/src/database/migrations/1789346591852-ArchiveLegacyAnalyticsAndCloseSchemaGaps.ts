import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cierre de los hallazgos de menor riesgo de la revisión arquitectónica:
 *
 * 1. branches sin unicidad de (tenant_id, name) — mismo hueco que ya se
 *    corrigió en plans. Se verifica antes de crear el índice: si hay
 *    duplicados existentes, la migración falla explícitamente.
 * 2. schedules.day_category sin CHECK (mismo patrón que status/gender).
 * 3. users_classes.attendance_marked_by sin FK real a users — se verificó
 *    contra dev que no hay valores huérfanos antes de escribir esto.
 * 4. users_plan_type_consumption sin created_at/updated_at, inconsistente
 *    con el resto de tablas de negocio.
 * 5. membership_sales y users_plan_events: confirmado que ya nada las lee
 *    ni las escribe (trigger retirado, admin-statistics ya no las toca —
 *    hay un test que lo verifica explícitamente). Se exportaron completas
 *    fuera de la base antes de esta migración; aquí solo se eliminan.
 */
export class ArchiveLegacyAnalyticsAndCloseSchemaGaps1789346591852
  implements MigrationInterface
{
  name = 'ArchiveLegacyAnalyticsAndCloseSchemaGaps1789346591852';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const duplicateBranches = await queryRunner.query(`
      SELECT tenant_id, name, COUNT(*) AS count
      FROM branches
      WHERE deleted_at IS NULL
      GROUP BY tenant_id, name
      HAVING COUNT(*) > 1
    `);
    if (duplicateBranches.length > 0) {
      throw new Error(
        `No se puede crear UQ_branches_tenant_name: existen sucursales con el mismo nombre en el mismo tenant sin borrar. Resuélvelos manualmente antes de reintentar esta migración: ${JSON.stringify(duplicateBranches)}`,
      );
    }
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_branches_tenant_name"
      ON branches(tenant_id, name) WHERE deleted_at IS NULL
    `);

    await this.addCheckIfMissing(
      queryRunner,
      'CK_schedules_day_category',
      `ALTER TABLE schedules ADD CONSTRAINT "CK_schedules_day_category" CHECK (day_category IN ('H', 'W', 'S'))`,
    );

    const orphanAttendance = await queryRunner.query(`
      SELECT DISTINCT attendance_marked_by FROM users_classes
      WHERE attendance_marked_by IS NOT NULL
        AND attendance_marked_by NOT IN (SELECT id FROM users)
    `);
    if (orphanAttendance.length > 0) {
      throw new Error(
        `No se puede crear la FK de attendance_marked_by: existen valores que no corresponden a ningún usuario: ${JSON.stringify(orphanAttendance)}`,
      );
    }
    await this.addCheckIfMissing(
      queryRunner,
      'FK_users_classes_attendance_marked_by',
      `ALTER TABLE users_classes ADD CONSTRAINT "FK_users_classes_attendance_marked_by" FOREIGN KEY (attendance_marked_by) REFERENCES users(id) ON DELETE SET NULL`,
    );

    await queryRunner.query(`
      ALTER TABLE users_plan_type_consumption
        ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
        ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now()
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS users_plan_events`);
    await queryRunner.query(`DROP TABLE IF EXISTS membership_sales`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // membership_sales / users_plan_events no se recrean: su contenido fue
    // exportado fuera de la base antes de eliminarlas, no hay forma de
    // deshacer el DROP sin restaurar ese export manualmente.
    await queryRunner.query(`
      ALTER TABLE users_plan_type_consumption
        DROP COLUMN IF EXISTS updated_at,
        DROP COLUMN IF EXISTS created_at
    `);
    await queryRunner.query(`
      ALTER TABLE users_classes
        DROP CONSTRAINT IF EXISTS "FK_users_classes_attendance_marked_by"
    `);
    await queryRunner.query(`
      ALTER TABLE schedules DROP CONSTRAINT IF EXISTS "CK_schedules_day_category"
    `);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_branches_tenant_name"`);
  }

  // Postgres no soporta ADD CONSTRAINT IF NOT EXISTS (ni para CHECK ni para
  // FOREIGN KEY); se busca en pg_constraint primero para que la migración
  // sea repetible.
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
