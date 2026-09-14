import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * users_classes mezclaba la reserva (status, plan que la financió,
 * cancelación) con la asistencia (attendance_status/marked_at/marked_by) —
 * dos conceptos con actores y momentos distintos: la reserva la crea la
 * clienta, la asistencia la marca un admin después de la clase.
 *
 * class_attendances solo tiene fila cuando alguien marcó asistencia —
 * ausencia de fila = UNKNOWN (mismo patrón que otras tablas satélite de
 * este esquema: la ausencia ES el estado por defecto, no hace falta
 * guardar 'UNKNOWN' explícito).
 */
export class SplitClassAttendanceFromUsersClasses1789348676185
  implements MigrationInterface
{
  name = 'SplitClassAttendanceFromUsersClasses1789348676185';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS class_attendances (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        users_class_id uuid NOT NULL UNIQUE REFERENCES users_classes(id) ON DELETE CASCADE,
        status varchar(12) NOT NULL CHECK (status IN ('ATTENDED', 'NO_SHOW')),
        marked_at timestamptz NOT NULL DEFAULT now(),
        marked_by uuid REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      INSERT INTO class_attendances (users_class_id, status, marked_at, marked_by)
      SELECT id, attendance_status, attendance_marked_at, attendance_marked_by
      FROM users_classes
      WHERE attendance_status IN ('ATTENDED', 'NO_SHOW')
    `);

    await queryRunner.query(`
      ALTER TABLE users_classes
        DROP CONSTRAINT IF EXISTS "CK_users_classes_attendance_status",
        DROP CONSTRAINT IF EXISTS "FK_users_classes_attendance_marked_by",
        DROP COLUMN IF EXISTS attendance_status,
        DROP COLUMN IF EXISTS attendance_marked_at,
        DROP COLUMN IF EXISTS attendance_marked_by
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users_classes
        ADD COLUMN IF NOT EXISTS attendance_status varchar(12) NOT NULL DEFAULT 'UNKNOWN',
        ADD COLUMN IF NOT EXISTS attendance_marked_at timestamptz,
        ADD COLUMN IF NOT EXISTS attendance_marked_by uuid
    `);
    await queryRunner.query(`
      ALTER TABLE users_classes
        ADD CONSTRAINT "CK_users_classes_attendance_status"
        CHECK (attendance_status IN ('UNKNOWN', 'ATTENDED', 'NO_SHOW'))
    `);
    await queryRunner.query(`
      ALTER TABLE users_classes
        ADD CONSTRAINT "FK_users_classes_attendance_marked_by"
        FOREIGN KEY (attendance_marked_by) REFERENCES users(id) ON DELETE SET NULL
    `);
    await queryRunner.query(`
      UPDATE users_classes uc
      SET attendance_status = ca.status,
          attendance_marked_at = ca.marked_at,
          attendance_marked_by = ca.marked_by
      FROM class_attendances ca
      WHERE ca.users_class_id = uc.id
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS class_attendances`);
  }
}
