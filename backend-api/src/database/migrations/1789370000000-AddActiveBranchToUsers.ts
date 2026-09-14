import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Sucursal que la clienta eligió como activa en el switcher de la app
 * (selector de sucursal/tipo de ejercicio del módulo cliente). Nullable:
 * hasta que elija una, o si su sucursal preferida se elimina (ON DELETE
 * SET NULL, no CASCADE — perder la preferencia no debería borrar al
 * usuario).
 */
export class AddActiveBranchToUsers1789370000000 implements MigrationInterface {
  name = 'AddActiveBranchToUsers1789370000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS active_branch_id uuid
          REFERENCES branches(id) ON DELETE SET NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users DROP COLUMN IF EXISTS active_branch_id
    `);
  }
}
