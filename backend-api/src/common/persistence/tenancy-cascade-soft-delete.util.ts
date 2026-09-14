import { QueryRunner } from 'typeorm';

/**
 * El borrado lógico no cascadea solo por tener FK con ON DELETE CASCADE:
 * esas reglas solo disparan en un DELETE físico real, y toda esta rama del
 * árbol (tenants→branches→schedules→classes, exercise_types→schedules) usa
 * softDelete(). Sin esto, borrar una sucursal deja sus horarios y clases
 * "activos" apuntando a una sucursal borrada.
 *
 * Vive en `common` (no en un solo módulo) porque tenants, branches y
 * exercise-types la necesitan por igual, y branches/exercise-types
 * comparten el mismo tramo final (schedules→classes).
 */

export async function cascadeSoftDeleteClassesForSchedules(
  queryRunner: QueryRunner,
  scheduleIds: string[],
): Promise<void> {
  if (scheduleIds.length === 0) return;
  await queryRunner.query(
    `UPDATE classes SET deleted_at = now() WHERE schedule_id = ANY($1) AND deleted_at IS NULL`,
    [scheduleIds],
  );
}

export async function cascadeSoftDeleteSchedulesByBranch(
  queryRunner: QueryRunner,
  branchId: string,
): Promise<void> {
  const schedules: { id: string }[] = await queryRunner.query(
    `UPDATE schedules SET deleted_at = now() WHERE branch_id = $1 AND deleted_at IS NULL RETURNING id`,
    [branchId],
  );
  await cascadeSoftDeleteClassesForSchedules(
    queryRunner,
    schedules.map((s) => s.id),
  );
}

export async function cascadeSoftDeleteSchedulesByExerciseType(
  queryRunner: QueryRunner,
  exerciseTypeId: string,
): Promise<void> {
  const schedules: { id: string }[] = await queryRunner.query(
    `UPDATE schedules SET deleted_at = now() WHERE exercise_type_id = $1 AND deleted_at IS NULL RETURNING id`,
    [exerciseTypeId],
  );
  await cascadeSoftDeleteClassesForSchedules(
    queryRunner,
    schedules.map((s) => s.id),
  );
}

export async function cascadeSoftDeleteBranch(
  queryRunner: QueryRunner,
  branchId: string,
): Promise<void> {
  await queryRunner.query(
    `UPDATE branch_exercise_types SET deleted_at = now() WHERE branch_id = $1 AND deleted_at IS NULL`,
    [branchId],
  );
  await cascadeSoftDeleteSchedulesByBranch(queryRunner, branchId);
}

export async function cascadeSoftDeleteExerciseType(
  queryRunner: QueryRunner,
  exerciseTypeId: string,
): Promise<void> {
  await queryRunner.query(
    `UPDATE branch_exercise_types SET deleted_at = now() WHERE exercise_type_id = $1 AND deleted_at IS NULL`,
    [exerciseTypeId],
  );
  await cascadeSoftDeleteSchedulesByExerciseType(queryRunner, exerciseTypeId);
}

/**
 * Alcance deliberadamente acotado a branches/exercise_types (y lo que
 * cuelga de ellos): NO cascadea a plans/users_plans/payment_methods/etc.
 * Borrar un tenant no debería silenciosamente ocultar historial de ventas
 * o planes de clientas — eso es una decisión de negocio aparte, no una
 * simple corrección de integridad como esta.
 */
export async function cascadeSoftDeleteTenant(
  queryRunner: QueryRunner,
  tenantId: string,
): Promise<void> {
  const branches: { id: string }[] = await queryRunner.query(
    `UPDATE branches SET deleted_at = now() WHERE tenant_id = $1 AND deleted_at IS NULL RETURNING id`,
    [tenantId],
  );
  for (const branch of branches) {
    await cascadeSoftDeleteBranch(queryRunner, branch.id);
  }

  const exerciseTypes: { id: string }[] = await queryRunner.query(
    `UPDATE exercise_types SET deleted_at = now() WHERE tenant_id = $1 AND deleted_at IS NULL RETURNING id`,
    [tenantId],
  );
  for (const exerciseType of exerciseTypes) {
    await cascadeSoftDeleteExerciseType(queryRunner, exerciseType.id);
  }
}
