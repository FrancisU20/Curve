import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * plans.base_price / price_per_class no tenían columna de moneda: la única
 * referencia a moneda en todo el esquema era membership_sales.currency
 * (tabla legada, congelada). Como tenants ya tiene country_code (la
 * fundación multi-tenant contempla operar en más de un país), un precio sin
 * moneda asociada es ambiguo en cuanto exista un tenant fuera de Ecuador.
 *
 * Mismo tipo y default que membership_sales.currency para no introducir un
 * tercer formato de moneda en el esquema. 'USD' es correcto hoy para el
 * único tenant real (Curve, Ecuador, cuya moneda oficial es el dólar) — no
 * es un valor arbitrario.
 */
export class AddCurrencyToPlans1789284753623 implements MigrationInterface {
  name = 'AddCurrencyToPlans1789284753623';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE plans
      ADD COLUMN IF NOT EXISTS currency char(3) NOT NULL DEFAULT 'USD'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE plans DROP COLUMN IF EXISTS currency`,
    );
  }
}
