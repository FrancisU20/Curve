import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * file_asset, payment_methods y users_nutritional_sheets quedaron afuera de
 * AddSoftDeleteToRemainingEntities1788406000000: son las últimas tres tablas
 * que seguían haciendo DELETE físico real (ver sus repositorios TypeORM).
 * payment_methods es la más sensible: puede estar referenciada por ventas
 * históricas y hoy nada impide borrarla de verdad.
 */
export class AddSoftDeleteToPaymentsFilesAndNutrition1789284561104
  implements MigrationInterface
{
  name = 'AddSoftDeleteToPaymentsFilesAndNutrition1789284561104';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE file_asset ADD COLUMN IF NOT EXISTS deleted_at timestamptz`,
    );
    await queryRunner.query(
      `ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS deleted_at timestamptz`,
    );
    await queryRunner.query(
      `ALTER TABLE users_nutritional_sheets ADD COLUMN IF NOT EXISTS deleted_at timestamptz`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE users_nutritional_sheets DROP COLUMN IF EXISTS deleted_at`,
    );
    await queryRunner.query(
      `ALTER TABLE payment_methods DROP COLUMN IF EXISTS deleted_at`,
    );
    await queryRunner.query(
      `ALTER TABLE file_asset DROP COLUMN IF EXISTS deleted_at`,
    );
  }
}
