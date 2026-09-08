import { MigrationInterface, QueryRunner } from 'typeorm';
import { CURVE_TENANT_ID } from './1788400000000-CreateTenancyFoundation';

/**
 * La migración anterior agregó las columnas reales de cobro a
 * payment_methods pero no sembró ningún dato: los datos bancarios de Curve
 * (Produbanco) seguían viviendo únicamente como texto estático en el
 * frontend, sin respaldo real en base de datos. Se siembra aquí para que el
 * checkout deje de leer un literal hardcodeado y pase a consumir
 * GET /payment-methods.
 */
export class SeedCurvePaymentMethod1788408000000 implements MigrationInterface {
  name = 'SeedCurvePaymentMethod1788408000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const existing = await queryRunner.query(
      `SELECT id FROM payment_methods
       WHERE tenant_id = $1 AND payment_type = 'Transferencia'
       LIMIT 1`,
      [CURVE_TENANT_ID],
    );
    if (existing.length) return;

    await queryRunner.query(
      `INSERT INTO payment_methods
         (tenant_id, payment_type, bank_name, account_number, account_holder, tax_id, instructions, status)
       VALUES ($1, 'Transferencia', $2, $3, $4, $5, $6, 'A')`,
      [
        CURVE_TENANT_ID,
        'Produbanco',
        '02005333063',
        'Curve Experience S.A.S.',
        '1091798469001',
        'Cuenta Corriente. Tel: 0985972177. Email: curvexperiencegomlop@gmail.com',
      ],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM payment_methods
       WHERE tenant_id = $1 AND payment_type = 'Transferencia'
         AND account_number = '02005333063'`,
      [CURVE_TENANT_ID],
    );
  }
}
