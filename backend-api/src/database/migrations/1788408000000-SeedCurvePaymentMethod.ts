import { MigrationInterface, QueryRunner } from 'typeorm';
import { CURVE_TENANT_ID } from './1788400000000-CreateTenancyFoundation';

/**
 * La migración anterior agregó las columnas reales de cobro a
 * payment_methods pero no sembró ningún dato: los datos bancarios de Curve
 * (Produbanco) seguían viviendo únicamente como texto estático en el
 * frontend, sin respaldo real en base de datos.
 *
 * payment_methods es anterior a las migraciones (no hay baseline versionado
 * — ver CLAUDE.md) y ya traía una fila 'Transferencia' sembrada de fábrica
 * para Curve con las columnas nuevas en NULL. Por eso esto es un UPDATE
 * condicionado a bank_name IS NULL, no un INSERT-si-no-existe: insertar una
 * fila nueva habría dejado la original huérfana con datos vacíos y el
 * checkout habría seguido sin datos bancarios que mostrar.
 */
export class SeedCurvePaymentMethod1788408000000 implements MigrationInterface {
  name = 'SeedCurvePaymentMethod1788408000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // SELECT primero, decide después — no UPDATE...RETURNING: el shape que
    // devuelve queryRunner.query() ahí no es confiable en todos los
    // entornos (verificado contra dev: local da [rows, affected], el
    // Lambda desplegado no siempre), y `if (updated.length)` sobre esa
    // tupla es truthy SIEMPRE — habría saltado el INSERT de más abajo
    // incluso cuando de verdad hacía falta uno, en cualquier base donde el
    // UPDATE no encontrara la fila de fábrica (ej. producción).
    const existing = await queryRunner.query(
      `SELECT id, bank_name FROM payment_methods
       WHERE tenant_id = $1 AND payment_type = 'Transferencia'
       LIMIT 1`,
      [CURVE_TENANT_ID],
    );

    if (existing.length && existing[0].bank_name === null) {
      await queryRunner.query(
        `UPDATE payment_methods
         SET bank_name = $2, account_number = $3, account_holder = $4,
             tax_id = $5, instructions = $6
         WHERE id = $1`,
        [
          existing[0].id,
          'Produbanco',
          '02005333063',
          'Curve Experience S.A.S.',
          '1091798469001',
          'Cuenta Corriente. Tel: 0985972177. Email: curvexperiencegomlop@gmail.com',
        ],
      );
      return;
    }

    if (existing.length) return; // ya sembrado (bank_name no nulo)

    // Ningún registro 'Transferencia' para Curve (ni siquiera el de fábrica
    // sin datos) — se crea uno nuevo.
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
      `UPDATE payment_methods
       SET bank_name = NULL, account_number = NULL, account_holder = NULL,
           tax_id = NULL, instructions = NULL
       WHERE tenant_id = $1 AND payment_type = 'Transferencia'
         AND account_number = '02005333063'`,
      [CURVE_TENANT_ID],
    );
  }
}
