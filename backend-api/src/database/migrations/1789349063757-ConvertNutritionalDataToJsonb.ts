import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * user_nutritional_data era `text` con JSON serializado a mano por el
 * frontend, sin ningún respaldo de tipo en la base — nada impedía guardar
 * texto que no fuera JSON válido. Pasa a `jsonb`: Postgres valida la forma
 * en el INSERT/UPDATE y queda disponible para consultar/indexar si algún
 * día hace falta.
 *
 * La forma interna (personalInformation/eatingHabits/diseasesInformation/
 * anthropometricData) se deja intacta — es una ficha de salud punto-en-el-
 * tiempo; si personalInformation duplica o no la identidad vigente en
 * users es una decisión de negocio (¿instantánea histórica intencional o
 * duplicado?) que no se resuelve en esta migración.
 */
export class ConvertNutritionalDataToJsonb1789349063757
  implements MigrationInterface
{
  name = 'ConvertNutritionalDataToJsonb1789349063757';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const invalid = await queryRunner.query(`
      SELECT id FROM users_nutritional_sheets
      WHERE NOT (user_nutritional_data IS JSON)
    `);
    if (invalid.length > 0) {
      throw new Error(
        `No se puede convertir user_nutritional_data a jsonb: hay filas con JSON inválido: ${JSON.stringify(invalid)}`,
      );
    }
    await queryRunner.query(`
      ALTER TABLE users_nutritional_sheets
      ALTER COLUMN user_nutritional_data TYPE jsonb
      USING user_nutritional_data::jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users_nutritional_sheets
      ALTER COLUMN user_nutritional_data TYPE text
      USING user_nutritional_data::text
    `);
  }
}
