import { MigrationInterface, QueryRunner } from 'typeorm';
import { CURVE_TENANT_ID } from './1788400000000-CreateTenancyFoundation';

/**
 * Reemplaza users.role (columna global, un solo valor) por user_tenant_roles
 * (relación por tenant, varios roles posibles a la vez). El backfill asigna,
 * para cada usuario existente, su rol actual dentro del tenant piloto Curve
 * — es el único tenant que existe hasta ahora, así que el mapeo es 1:1.
 */
export class CreateRolesPerTenant1788402000000 implements MigrationInterface {
  name = 'CreateRolesPerTenant1788402000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS roles (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        code varchar(30) UNIQUE NOT NULL,
        name varchar(100) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      )
    `);
    await queryRunner.query(`
      INSERT INTO roles (code, name) VALUES
        ('admin', 'Administradora'),
        ('client', 'Clienta'),
        ('promoter', 'Promotora'),
        ('tester', 'Tester')
      ON CONFLICT (code) DO NOTHING
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS user_tenant_roles (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_user_tenant_role"
      ON user_tenant_roles(user_id, tenant_id, role_id) WHERE deleted_at IS NULL
    `);

    // Backfill: el rol vigente de cada usuario se traslada al tenant piloto.
    await queryRunner.query(
      `
      INSERT INTO user_tenant_roles (user_id, tenant_id, role_id)
      SELECT u.id, $1, r.id
      FROM users u
      JOIN roles r ON r.code = u.role::text
      ON CONFLICT DO NOTHING
      `,
      [CURVE_TENANT_ID],
    );

    await queryRunner.query(`ALTER TABLE users DROP COLUMN IF EXISTS role`);
    await queryRunner.query(`DROP TYPE IF EXISTS users_role_enum`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS role varchar(20) NOT NULL DEFAULT 'client'
    `);
    // Restaura un rol por usuario (el primero encontrado) a partir de la
    // relación por tenant; si un usuario llegó a tener varios roles, el
    // rollback solo puede conservar uno, es una pérdida de fidelidad
    // aceptable para un downgrade de esquema.
    await queryRunner.query(`
      UPDATE users u
      SET role = sub.code
      FROM (
        SELECT DISTINCT ON (utr.user_id) utr.user_id, r.code
        FROM user_tenant_roles utr
        JOIN roles r ON r.id = utr.role_id
        WHERE utr.deleted_at IS NULL
        ORDER BY utr.user_id, utr.created_at ASC
      ) sub
      WHERE sub.user_id = u.id
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS user_tenant_roles`);
    await queryRunner.query(`DROP TABLE IF EXISTS roles`);
  }
}
