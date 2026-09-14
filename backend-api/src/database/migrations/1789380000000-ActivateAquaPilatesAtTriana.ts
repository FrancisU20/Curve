import { MigrationInterface, QueryRunner } from 'typeorm';
import { CURVE_TENANT_ID } from './1788400000000-CreateTenancyFoundation';

/**
 * Aqua Pilates en Curve Triana ya tenía el horario (mismo día/hora que
 * Reformer en Curve Galo Plaza) y las clases generadas con 5 cupos, pero
 * branch_exercise_types.is_active seguía en false — ese flag es lo que
 * filtra qué tipos aparecen como reservables por sucursal (ver
 * BranchTypeormRepository.getExerciseTypes/getBranchSummary), así que la
 * app cliente nunca las mostraba aunque los datos ya estuvieran completos.
 *
 * No-op si esa combinación sucursal/tipo no existe en el entorno (ej.
 * producción, que todavía no tiene branches/exercise_types con estos
 * nombres) — solo activa una fila existente, nunca inserta datos nuevos.
 */
export class ActivateAquaPilatesAtTriana1789380000000
  implements MigrationInterface
{
  name = 'ActivateAquaPilatesAtTriana1789380000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE branch_exercise_types bet
       SET is_active = true
       FROM branches b, exercise_types et
       WHERE bet.branch_id = b.id
         AND bet.exercise_type_id = et.id
         AND bet.deleted_at IS NULL
         AND b.tenant_id = $1
         AND b.name = 'Curve Triana'
         AND et.code = 'aqua'`,
      [CURVE_TENANT_ID],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE branch_exercise_types bet
       SET is_active = false
       FROM branches b, exercise_types et
       WHERE bet.branch_id = b.id
         AND bet.exercise_type_id = et.id
         AND bet.deleted_at IS NULL
         AND b.tenant_id = $1
         AND b.name = 'Curve Triana'
         AND et.code = 'aqua'`,
      [CURVE_TENANT_ID],
    );
  }
}
