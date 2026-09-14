import { MigrationInterface, QueryRunner } from 'typeorm';
import { TRADICIONAL_EXERCISE_TYPE_ID } from './1788400000000-CreateTenancyFoundation';

/**
 * 1788403000000 volvió cada plan pre-existente "100% Tradicional" (única
 * fila en plan_type_allocations, ese exercise_type) porque en ese momento
 * Tradicional era el único tipo del negocio — un default razonable, pero
 * no la intención real: esos planes nunca fueron "solo Tradicional" por
 * elección, simplemente no existía otro tipo todavía. Ahora que Aqua
 * Pilates existe (ver 1789385000000), esta migración corrige esa
 * atribución accidental convirtiéndolos en "plan maestro" (pool
 * compartido entre cualquier tipo, exercise_type_id NULL — ver
 * 1789360000000) para que una clienta con un plan de antes de Aqua pueda
 * reservar también clases de Aqua con el mismo plan.
 *
 * Alcance, verificado contra dev (donde esta conversión ya se hizo a mano
 * antes de existir como migración):
 *   - Catálogo (plan_type_allocations): TODO plan cuya única asignación
 *     sea Tradicional pasa a maestro — afecta compras futuras de ese plan.
 *   - Consumo (users_plan_type_consumption): SOLO de planes ACTUALMENTE
 *     ACTIVOS (users_plans.status = 'A') — una clienta con plan activo
 *     gana acceso a Aqua de inmediato. Los planes ya completados/vencidos
 *     no se tocan: son historial cerrado, no importa para reservas futuras.
 *   - Un plan "mix" (más de una fila de asignación, ej. Tradicional +
 *     Aqua ya elegidos a propósito) nunca califica — la condición exige
 *     que sea la ÚNICA fila del plan/compra.
 */
export class ConvertLegacyPlansToMasterPlans1789390000000
  implements MigrationInterface
{
  name = 'ConvertLegacyPlansToMasterPlans1789390000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
      UPDATE plan_type_allocations pta
      SET exercise_type_id = NULL
      WHERE pta.exercise_type_id = $1
        AND (
          SELECT count(*) FROM plan_type_allocations pta2
          WHERE pta2.plan_id = pta.plan_id
        ) = 1
      `,
      [TRADICIONAL_EXERCISE_TYPE_ID],
    );

    await queryRunner.query(
      `
      UPDATE users_plan_type_consumption uptc
      SET exercise_type_id = NULL
      FROM users_plans up
      WHERE uptc.users_plan_id = up.id
        AND up.status = 'A'
        AND uptc.exercise_type_id = $1
        AND (
          SELECT count(*) FROM users_plan_type_consumption uptc2
          WHERE uptc2.users_plan_id = uptc.users_plan_id
        ) = 1
      `,
      [TRADICIONAL_EXERCISE_TYPE_ID],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Reversión best-effort, misma forma que la regla de subida: solo
    // filas comodín que son la única de su plan/compra vuelven a
    // Tradicional. No hay manera de distinguir un maestro creado por esta
    // migración de uno legítimo creado después a propósito (ver
    // 1789360000000) — down() no debería usarse una vez que existan
    // planes maestro intencionales creados por la app.
    await queryRunner.query(
      `
      UPDATE plan_type_allocations pta
      SET exercise_type_id = $1
      WHERE pta.exercise_type_id IS NULL
        AND (
          SELECT count(*) FROM plan_type_allocations pta2
          WHERE pta2.plan_id = pta.plan_id
        ) = 1
      `,
      [TRADICIONAL_EXERCISE_TYPE_ID],
    );

    await queryRunner.query(
      `
      UPDATE users_plan_type_consumption uptc
      SET exercise_type_id = $1
      FROM users_plans up
      WHERE uptc.users_plan_id = up.id
        AND up.status = 'A'
        AND uptc.exercise_type_id IS NULL
        AND (
          SELECT count(*) FROM users_plan_type_consumption uptc2
          WHERE uptc2.users_plan_id = uptc.users_plan_id
        ) = 1
      `,
      [TRADICIONAL_EXERCISE_TYPE_ID],
    );
  }
}
