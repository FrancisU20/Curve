import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Borrado lógico para las cuatro entidades que todavía hacían DELETE físico
 * (Plan y UsersPlan ya lo recibieron en las Slices 4-5): users, classes,
 * schedules, users_classes.
 *
 * users.email/dni_number/phone tenían UNIQUE de columna (bloquean para
 * siempre, incluso tras desactivar la fila). Pasan a índices únicos
 * PARCIALES (WHERE deleted_at IS NULL) para poder reutilizar esos valores
 * una vez que la persona original quedó desactivada. Los nombres de las
 * constraints originales fueron generados por TypeORM/Postgres y no están
 * documentados en ninguna migración previa (no existe baseline del esquema
 * anterior a estas migraciones); se localizan dinámicamente vía
 * pg_constraint en vez de asumir un nombre fijo.
 */
export class AddSoftDeleteToRemainingEntities1788406000000
  implements MigrationInterface
{
  name = 'AddSoftDeleteToRemainingEntities1788406000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at timestamptz`,
    );

    await queryRunner.query(`
      DO $$
      DECLARE
        col text;
        cols text[] := ARRAY['email', 'dni_number', 'phone'];
        r record;
      BEGIN
        FOREACH col IN ARRAY cols LOOP
          FOR r IN
            SELECT con.conname
            FROM pg_constraint con
            JOIN pg_class rel ON rel.oid = con.conrelid
            WHERE rel.relname = 'users'
              AND con.contype = 'u'
              AND (
                SELECT array_agg(attname::text ORDER BY attnum)
                FROM pg_attribute
                WHERE attrelid = con.conrelid AND attnum = ANY(con.conkey)
              ) = ARRAY[col]
          LOOP
            EXECUTE format('ALTER TABLE users DROP CONSTRAINT %I', r.conname);
          END LOOP;
        END LOOP;
      END $$;
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_email_active"
      ON users(email) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_dni_number_active"
      ON users(dni_number) WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_phone_active"
      ON users(phone) WHERE deleted_at IS NULL
    `);

    await queryRunner.query(
      `ALTER TABLE classes ADD COLUMN IF NOT EXISTS deleted_at timestamptz`,
    );
    await queryRunner.query(
      `ALTER TABLE schedules ADD COLUMN IF NOT EXISTS deleted_at timestamptz`,
    );
    await queryRunner.query(
      `ALTER TABLE users_classes ADD COLUMN IF NOT EXISTS deleted_at timestamptz`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE users_classes DROP COLUMN IF EXISTS deleted_at`,
    );
    await queryRunner.query(
      `ALTER TABLE schedules DROP COLUMN IF EXISTS deleted_at`,
    );
    await queryRunner.query(
      `ALTER TABLE classes DROP COLUMN IF EXISTS deleted_at`,
    );

    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_users_phone_active"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_users_dni_number_active"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_users_email_active"`);

    // No se restauran los nombres originales de constraint (no están
    // documentados); se recrean como UNIQUE simples con nombre propio,
    // funcionalmente equivalentes al estado previo a esta migración.
    await queryRunner.query(`
      ALTER TABLE users
        ADD CONSTRAINT "UQ_users_email" UNIQUE (email),
        ADD CONSTRAINT "UQ_users_dni_number" UNIQUE (dni_number),
        ADD CONSTRAINT "UQ_users_phone" UNIQUE (phone)
    `);
    await queryRunner.query(
      `ALTER TABLE users DROP COLUMN IF EXISTS deleted_at`,
    );
  }
}
