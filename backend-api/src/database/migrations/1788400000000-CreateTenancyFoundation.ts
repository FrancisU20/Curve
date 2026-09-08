import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * IDs sembrados fijos (no generados) para que migraciones posteriores puedan
 * referenciar el tenant/sucursal/tipo piloto sin subconsultas correlacionadas.
 */
export const CURVE_TENANT_ID = '00000000-0000-4000-8000-000000000001';
export const CURVE_GALO_PLAZA_BRANCH_ID =
  '00000000-0000-4000-8000-000000000002';
export const TRADICIONAL_EXERCISE_TYPE_ID =
  '00000000-0000-4000-8000-000000000003';

export class CreateTenancyFoundation1788400000000
  implements MigrationInterface
{
  name = 'CreateTenancyFoundation1788400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS tenants (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        code varchar(50) UNIQUE NOT NULL,
        name varchar(100) NOT NULL,
        color varchar(7),
        country_code varchar(2) NOT NULL,
        timezone varchar(50) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS branches (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        name varchar(100) NOT NULL,
        color varchar(7),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS exercise_types (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        code varchar(50) NOT NULL,
        name varchar(100) NOT NULL,
        color varchar(7),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_exercise_type_tenant_code"
      ON exercise_types(tenant_id, code) WHERE deleted_at IS NULL
    `);

    // Unicidad de (branch_id, exercise_type_id) es INCONDICIONAL (no parcial):
    // una FK compuesta no puede apuntar a un índice único parcial. "Quitar"
    // un tipo de una sucursal se modela con is_active=false (toggle sobre la
    // misma fila), no con deleted_at — deleted_at queda para limpieza real de
    // filas erróneas, no para el flujo normal de habilitar/deshabilitar.
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS branch_exercise_types (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
        exercise_type_id uuid NOT NULL REFERENCES exercise_types(id) ON DELETE CASCADE,
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz,
        CONSTRAINT "UQ_branch_exercise_type" UNIQUE (branch_id, exercise_type_id)
      )
    `);

    // Semilla: tenant piloto Curve, su única sucursal actual y su único tipo
    // de ejercicio actual, reflejando exactamente el estado real del negocio.
    await queryRunner.query(
      `
      INSERT INTO tenants (id, code, name, country_code, timezone)
      VALUES ($1, 'curve', 'Curve', 'EC', 'America/Guayaquil')
      ON CONFLICT (id) DO NOTHING
      `,
      [CURVE_TENANT_ID],
    );
    await queryRunner.query(
      `
      INSERT INTO branches (id, tenant_id, name)
      VALUES ($1, $2, 'Curve Galo Plaza')
      ON CONFLICT (id) DO NOTHING
      `,
      [CURVE_GALO_PLAZA_BRANCH_ID, CURVE_TENANT_ID],
    );
    await queryRunner.query(
      `
      INSERT INTO exercise_types (id, tenant_id, code, name)
      VALUES ($1, $2, 'tradicional', 'Tradicional')
      ON CONFLICT (id) DO NOTHING
      `,
      [TRADICIONAL_EXERCISE_TYPE_ID, CURVE_TENANT_ID],
    );
    await queryRunner.query(
      `
      INSERT INTO branch_exercise_types (branch_id, exercise_type_id)
      VALUES ($1, $2)
      ON CONFLICT DO NOTHING
      `,
      [CURVE_GALO_PLAZA_BRANCH_ID, TRADICIONAL_EXERCISE_TYPE_ID],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS branch_exercise_types`);
    await queryRunner.query(`DROP TABLE IF EXISTS exercise_types`);
    await queryRunner.query(`DROP TABLE IF EXISTS branches`);
    await queryRunner.query(`DROP TABLE IF EXISTS tenants`);
  }
}
