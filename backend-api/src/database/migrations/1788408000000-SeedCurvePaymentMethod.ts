import { MigrationInterface, QueryRunner } from 'typeorm';
import { CURVE_TENANT_ID } from './1788400000000-CreateTenancyFoundation';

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
      `INSERT INTO payment_methods (tenant_id, payment_type, status)
       VALUES ($1, 'Transferencia', 'A')`,
      [CURVE_TENANT_ID],
    );
  }

  public async down(): Promise<void> {}
}
