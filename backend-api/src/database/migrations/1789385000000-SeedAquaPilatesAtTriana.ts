import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  CURVE_TENANT_ID,
  CURVE_GALO_PLAZA_BRANCH_ID,
  TRADICIONAL_EXERCISE_TYPE_ID,
} from './1788400000000-CreateTenancyFoundation';

const TRIANA_BRANCH_NAME = 'Curve Triana';
const TRIANA_BRANCH_COLOR = '#3779d5';
const AQUA_TYPE_CODE = 'aqua';
const AQUA_TYPE_NAME = 'Aqua Pilates';
const AQUA_TYPE_COLOR = '#0d68d6';
const AQUA_CAPACITY = 5;

/**
 * Curve Triana + Aqua Pilates existen en dev como datos de negocio reales
 * (creados a través de la app: Catálogo, agenda de clases), no como parte
 * del esquema — por eso ninguna migración anterior los sembraba y no
 * aparecían en un ambiente que solo corre el historial de migraciones
 * (producción). Esta migración reproduce exactamente ese estado:
 *
 *   1. Sucursal "Curve Triana" (si no existe).
 *   2. Tipo de ejercicio "Aqua Pilates" (si no existe).
 *   3. branch_exercise_types activo entre ambos.
 *   4. Los mismos horarios (day_category/start_hour/end_hour) que ya tiene
 *      Reformer/Tradicional en Curve Galo Plaza — cualquiera sea ese
 *      horario real en el ambiente donde corre, no un valor fijo copiado
 *      de dev.
 *   5. Una clase por cada horario nuevo, en las mismas fechas que ya
 *      existen para el horario espejo de Galo Plaza, con 5 cupos fijos
 *      (regla de negocio: "las clases aqua son de 5 cupos por clase").
 *
 * Todo el bloque es idempotente (guardas NOT EXISTS) y no-op si Curve Galo
 * Plaza / Tradicional no tienen horarios en el ambiente — no inventa
 * fechas ni horarios que no existan ya en la sucursal origen.
 */
export class SeedAquaPilatesAtTriana1789385000000
  implements MigrationInterface
{
  name = 'SeedAquaPilatesAtTriana1789385000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Sucursal Curve Triana
    await queryRunner.query(
      `
      INSERT INTO branches (tenant_id, name, color)
      SELECT $1::uuid, $2::varchar, $3::varchar
      WHERE NOT EXISTS (
        SELECT 1 FROM branches
        WHERE tenant_id = $1 AND name = $2 AND deleted_at IS NULL
      )
      `,
      [CURVE_TENANT_ID, TRIANA_BRANCH_NAME, TRIANA_BRANCH_COLOR],
    );
    const [trianaBranch] = await queryRunner.query(
      `SELECT id FROM branches
       WHERE tenant_id = $1 AND name = $2 AND deleted_at IS NULL
       LIMIT 1`,
      [CURVE_TENANT_ID, TRIANA_BRANCH_NAME],
    );
    if (!trianaBranch) return; // no debería pasar, pero no seguimos sin sucursal
    const trianaBranchId: string = trianaBranch.id;

    // 2. Tipo de ejercicio Aqua Pilates
    await queryRunner.query(
      `
      INSERT INTO exercise_types (tenant_id, code, name, color)
      SELECT $1::uuid, $2::varchar, $3::varchar, $4::varchar
      WHERE NOT EXISTS (
        SELECT 1 FROM exercise_types
        WHERE tenant_id = $1 AND code = $2 AND deleted_at IS NULL
      )
      `,
      [CURVE_TENANT_ID, AQUA_TYPE_CODE, AQUA_TYPE_NAME, AQUA_TYPE_COLOR],
    );
    const [aquaType] = await queryRunner.query(
      `SELECT id FROM exercise_types
       WHERE tenant_id = $1 AND code = $2 AND deleted_at IS NULL
       LIMIT 1`,
      [CURVE_TENANT_ID, AQUA_TYPE_CODE],
    );
    if (!aquaType) return;
    const aquaTypeId: string = aquaType.id;

    // 3. branch_exercise_types activo (inserta o activa si ya existía inactivo)
    await queryRunner.query(
      `
      INSERT INTO branch_exercise_types (branch_id, exercise_type_id, is_active)
      SELECT $1, $2, true
      WHERE NOT EXISTS (
        SELECT 1 FROM branch_exercise_types
        WHERE branch_id = $1 AND exercise_type_id = $2 AND deleted_at IS NULL
      )
      `,
      [trianaBranchId, aquaTypeId],
    );
    await queryRunner.query(
      `
      UPDATE branch_exercise_types
      SET is_active = true
      WHERE branch_id = $1 AND exercise_type_id = $2 AND deleted_at IS NULL
      `,
      [trianaBranchId, aquaTypeId],
    );

    // 4. Horarios — espejo de Reformer/Tradicional en Curve Galo Plaza
    await queryRunner.query(
      `
      INSERT INTO schedules (branch_id, exercise_type_id, day_category, start_hour, end_hour)
      SELECT $1, $2, src.day_category, src.start_hour, src.end_hour
      FROM schedules src
      WHERE src.branch_id = $3 AND src.exercise_type_id = $4 AND src.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM schedules dst
          WHERE dst.branch_id = $1 AND dst.exercise_type_id = $2
            AND dst.day_category = src.day_category
            AND dst.start_hour = src.start_hour
            AND dst.end_hour = src.end_hour
            AND dst.deleted_at IS NULL
        )
      `,
      [
        trianaBranchId,
        aquaTypeId,
        CURVE_GALO_PLAZA_BRANCH_ID,
        TRADICIONAL_EXERCISE_TYPE_ID,
      ],
    );

    // 5. Clases — mismas fechas que el horario espejo, 5 cupos fijos
    await queryRunner.query(
      `
      INSERT INTO classes (schedule_id, class_date, available_classes)
      SELECT dst.id, src_class.class_date, $5
      FROM classes src_class
      JOIN schedules src ON src.id = src_class.schedule_id
      JOIN schedules dst
        ON dst.branch_id = $1 AND dst.exercise_type_id = $2
       AND dst.day_category = src.day_category
       AND dst.start_hour = src.start_hour
       AND dst.end_hour = src.end_hour
       AND dst.deleted_at IS NULL
      WHERE src.branch_id = $3 AND src.exercise_type_id = $4 AND src.deleted_at IS NULL
        AND src_class.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM classes dst_class
          WHERE dst_class.schedule_id = dst.id
            AND dst_class.class_date = src_class.class_date
            AND dst_class.deleted_at IS NULL
        )
      `,
      [
        trianaBranchId,
        aquaTypeId,
        CURVE_GALO_PLAZA_BRANCH_ID,
        TRADICIONAL_EXERCISE_TYPE_ID,
        AQUA_CAPACITY,
      ],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Reversión best-effort: borra únicamente lo que esta migración pudo
    // haber creado (por nombre/código), nunca reservas u otros datos que
    // dependan de estas filas — si alguien ya reservó una clase de Aqua en
    // Triana, el borrado en cascada de esas clases se detiene solo en el
    // operador, no automáticamente (ON DELETE CASCADE de classes no aplica
    // a users_classes, que no tiene esa FK con cascada).
    const [triana] = await queryRunner.query(
      `SELECT id FROM branches WHERE tenant_id = $1 AND name = $2 AND deleted_at IS NULL LIMIT 1`,
      [CURVE_TENANT_ID, TRIANA_BRANCH_NAME],
    );
    const [aqua] = await queryRunner.query(
      `SELECT id FROM exercise_types WHERE tenant_id = $1 AND code = $2 AND deleted_at IS NULL LIMIT 1`,
      [CURVE_TENANT_ID, AQUA_TYPE_CODE],
    );
    if (!triana || !aqua) return;

    await queryRunner.query(
      `DELETE FROM classes WHERE schedule_id IN (
         SELECT id FROM schedules WHERE branch_id = $1 AND exercise_type_id = $2
       )`,
      [triana.id, aqua.id],
    );
    await queryRunner.query(
      `DELETE FROM schedules WHERE branch_id = $1 AND exercise_type_id = $2`,
      [triana.id, aqua.id],
    );
    await queryRunner.query(
      `DELETE FROM branch_exercise_types WHERE branch_id = $1 AND exercise_type_id = $2`,
      [triana.id, aqua.id],
    );
  }
}
