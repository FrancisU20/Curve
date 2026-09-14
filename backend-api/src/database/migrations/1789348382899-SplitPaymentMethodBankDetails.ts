import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * payment_methods mezclaba el catálogo (tipo de pago) con datos bancarios
 * que solo tienen sentido para un subtipo (Transferencia) — el resto
 * quedaba NULL siempre. Además payment_type era un enum nativo cuyos
 * VALORES eran etiquetas en español ('Transferencia', 'Tarjeta de
 * Crédito'), mezclando dato con presentación e inconsistente con el resto
 * del esquema (roles.code, status A/I/C).
 *
 * type_code reemplaza payment_type con un código estable
 * (TRANSFER/CARD/CASH); los campos bancarios se mueven a
 * payment_method_bank_details (1:1).
 */
export class SplitPaymentMethodBankDetails1789348382899
  implements MigrationInterface
{
  name = 'SplitPaymentMethodBankDetails1789348382899';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS payment_method_bank_details (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        payment_method_id uuid NOT NULL UNIQUE REFERENCES payment_methods(id) ON DELETE CASCADE,
        bank_name varchar(100),
        account_number varchar(50),
        account_holder varchar(150),
        tax_id varchar(50),
        instructions text
      )
    `);
    await queryRunner.query(`
      INSERT INTO payment_method_bank_details
        (payment_method_id, bank_name, account_number, account_holder, tax_id, instructions)
      SELECT id, bank_name, account_number, account_holder, tax_id, instructions
      FROM payment_methods
      WHERE bank_name IS NOT NULL
         OR account_number IS NOT NULL
         OR account_holder IS NOT NULL
         OR tax_id IS NOT NULL
         OR instructions IS NOT NULL
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE payment_methods_type_code_enum AS ENUM ('TRANSFER', 'CARD', 'CASH');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      ALTER TABLE payment_methods
      ADD COLUMN IF NOT EXISTS type_code payment_methods_type_code_enum
    `);
    await queryRunner.query(`
      UPDATE payment_methods SET type_code = CASE payment_type
        WHEN 'Transferencia' THEN 'TRANSFER'::payment_methods_type_code_enum
        WHEN 'Tarjeta de Crédito' THEN 'CARD'::payment_methods_type_code_enum
        WHEN 'Efectivo' THEN 'CASH'::payment_methods_type_code_enum
      END
      WHERE type_code IS NULL
    `);
    await queryRunner.query(
      `ALTER TABLE payment_methods ALTER COLUMN type_code SET NOT NULL`,
    );

    await queryRunner.query(`
      ALTER TABLE payment_methods
        DROP COLUMN IF EXISTS payment_type,
        DROP COLUMN IF EXISTS bank_name,
        DROP COLUMN IF EXISTS account_number,
        DROP COLUMN IF EXISTS account_holder,
        DROP COLUMN IF EXISTS tax_id,
        DROP COLUMN IF EXISTS instructions
    `);
    await queryRunner.query(
      `DROP TYPE IF EXISTS payment_methods_payment_type_enum`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE payment_methods_payment_type_enum AS ENUM ('Transferencia', 'Tarjeta de Crédito', 'Efectivo');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      ALTER TABLE payment_methods
        ADD COLUMN IF NOT EXISTS payment_type payment_methods_payment_type_enum,
        ADD COLUMN IF NOT EXISTS bank_name varchar(100),
        ADD COLUMN IF NOT EXISTS account_number varchar(50),
        ADD COLUMN IF NOT EXISTS account_holder varchar(150),
        ADD COLUMN IF NOT EXISTS tax_id varchar(50),
        ADD COLUMN IF NOT EXISTS instructions text
    `);
    await queryRunner.query(`
      UPDATE payment_methods SET payment_type = CASE type_code
        WHEN 'TRANSFER' THEN 'Transferencia'::payment_methods_payment_type_enum
        WHEN 'CARD' THEN 'Tarjeta de Crédito'::payment_methods_payment_type_enum
        WHEN 'CASH' THEN 'Efectivo'::payment_methods_payment_type_enum
      END
    `);
    await queryRunner.query(`
      UPDATE payment_methods pm
      SET bank_name = d.bank_name, account_number = d.account_number,
          account_holder = d.account_holder, tax_id = d.tax_id, instructions = d.instructions
      FROM payment_method_bank_details d
      WHERE d.payment_method_id = pm.id
    `);
    await queryRunner.query(
      `ALTER TABLE payment_methods ALTER COLUMN payment_type SET NOT NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE payment_methods DROP COLUMN IF EXISTS type_code`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS payment_methods_type_code_enum`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS payment_method_bank_details`);
  }
}
