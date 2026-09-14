import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * create-class/update-class y create-schedule/update-schedule chequean
 * duplicados ("¿ya existe una clase en esa fecha+horario?",
 * "¿ya existe un horario en ese día/hora para esa sucursal+tipo?") con un
 * findOne() seguido de un save()/update() sin transacción ni lock — dos
 * altas administrativas concurrentes podrían colar una sesión o un
 * horario duplicado, cada uno con su propio contador de cupos
 * independiente. Exposición baja (acción de admin, no de clientas), pero
 * mismo patrón que el resto de esta serie de migraciones: un índice único
 * parcial en vez de un lock, protege cualquier camino de escritura futuro.
 *
 * Verificado sin datos duplicados existentes en dev y en prod antes de
 * esta migración — no debería fallar contra ningún ambiente real.
 */
export class AddUniqueClassAndScheduleIndexes1789396000000
  implements MigrationInterface
{
  name = 'AddUniqueClassAndScheduleIndexes1789396000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_class_schedule_date"
      ON classes(schedule_id, class_date)
      WHERE deleted_at IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_schedule_branch_type_day_hour"
      ON schedules(branch_id, exercise_type_id, day_category, start_hour)
      WHERE deleted_at IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_schedule_branch_type_day_hour"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_class_schedule_date"`);
  }
}
