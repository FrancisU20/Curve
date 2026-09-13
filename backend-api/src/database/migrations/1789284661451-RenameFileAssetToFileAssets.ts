import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * file_asset era la única tabla en singular en todo el esquema (el resto:
 * users, classes, branches, tenants, roles, plans... está en plural).
 * Índices y constraints existentes se conservan tal cual al renombrar
 * (Postgres no exige renombrarlos también).
 */
export class RenameFileAssetToFileAssets1789284661451
  implements MigrationInterface
{
  name = 'RenameFileAssetToFileAssets1789284661451';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE file_asset RENAME TO file_assets`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE file_assets RENAME TO file_asset`);
  }
}
