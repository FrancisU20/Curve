import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * users.sms_otp/sms_otp_expires_at mezclaban identidad permanente con
 * estado transitorio de autenticación: cada envío/verificación de OTP
 * reescribía la fila completa de la clienta. Se extraen a
 * user_otp_challenges (a lo sumo un desafío vigente por usuario — user_id
 * único). El backfill solo importa si hay un OTP realmente vigente al
 * momento de correr esto (verificado en dev: 0 filas); si ya expiró, no
 * tiene sentido migrarlo.
 */
export class SplitOtpChallengeFromUsers1789347771884
  implements MigrationInterface
{
  name = 'SplitOtpChallengeFromUsers1789347771884';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS user_otp_challenges (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        code varchar(255) NOT NULL,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      INSERT INTO user_otp_challenges (user_id, code, expires_at)
      SELECT id, sms_otp, sms_otp_expires_at
      FROM users
      WHERE sms_otp IS NOT NULL
        AND sms_otp_expires_at IS NOT NULL
        AND sms_otp_expires_at > now()
      ON CONFLICT (user_id) DO NOTHING
    `);

    await queryRunner.query(`
      ALTER TABLE users
        DROP COLUMN IF EXISTS sms_otp,
        DROP COLUMN IF EXISTS sms_otp_expires_at
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS sms_otp varchar(255),
        ADD COLUMN IF NOT EXISTS sms_otp_expires_at timestamptz
    `);
    await queryRunner.query(`
      UPDATE users u
      SET sms_otp = c.code, sms_otp_expires_at = c.expires_at
      FROM user_otp_challenges c
      WHERE c.user_id = u.id
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS user_otp_challenges`);
  }
}
