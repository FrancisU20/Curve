import { MigrationInterface, QueryRunner } from 'typeorm';
import { CURVE_TENANT_ID } from './1788400000000-CreateTenancyFoundation';

/**
 * payment_methods, file_asset y users_nutritional_sheets pasan a ser por
 * tenant. payment_methods además gana los campos reales de cobro (banco,
 * cuenta, titular, identificación tributaria, instrucciones) que hoy viven
 * como texto estático en el frontend, sin ningún respaldo en base de datos.
 */
export class AddTenancyToPaymentsFilesAndNutrition1788407000000
  implements MigrationInterface
{
  name = 'AddTenancyToPaymentsFilesAndNutrition1788407000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE payment_methods
        ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
        ADD COLUMN IF NOT EXISTS bank_name varchar(100),
        ADD COLUMN IF NOT EXISTS account_number varchar(50),
        ADD COLUMN IF NOT EXISTS account_holder varchar(150),
        ADD COLUMN IF NOT EXISTS tax_id varchar(50),
        ADD COLUMN IF NOT EXISTS instructions text
    `);
    await queryRunner.query(
      `UPDATE payment_methods SET tenant_id = $1 WHERE tenant_id IS NULL`,
      [CURVE_TENANT_ID],
    );
    await queryRunner.query(
      `ALTER TABLE payment_methods ALTER COLUMN tenant_id SET NOT NULL`,
    );

    await queryRunner.query(`
      ALTER TABLE file_asset
        ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE
    `);
    await queryRunner.query(
      `UPDATE file_asset SET tenant_id = $1 WHERE tenant_id IS NULL`,
      [CURVE_TENANT_ID],
    );
    await queryRunner.query(
      `ALTER TABLE file_asset ALTER COLUMN tenant_id SET NOT NULL`,
    );

    await queryRunner.query(`
      ALTER TABLE users_nutritional_sheets
        ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE
    `);
    await queryRunner.query(
      `UPDATE users_nutritional_sheets SET tenant_id = $1 WHERE tenant_id IS NULL`,
      [CURVE_TENANT_ID],
    );
    await queryRunner.query(
      `ALTER TABLE users_nutritional_sheets ALTER COLUMN tenant_id SET NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE users_nutritional_sheets DROP COLUMN IF EXISTS tenant_id`,
    );
    await queryRunner.query(
      `ALTER TABLE file_asset DROP COLUMN IF EXISTS tenant_id`,
    );
    await queryRunner.query(`
      ALTER TABLE payment_methods
        DROP COLUMN IF EXISTS tenant_id,
        DROP COLUMN IF EXISTS bank_name,
        DROP COLUMN IF EXISTS account_number,
        DROP COLUMN IF EXISTS account_holder,
        DROP COLUMN IF EXISTS tax_id,
        DROP COLUMN IF EXISTS instructions
    `);
  }
}
