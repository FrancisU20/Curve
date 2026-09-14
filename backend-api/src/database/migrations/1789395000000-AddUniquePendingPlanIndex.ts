import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 1788404000000 protegió "un solo plan ACTIVO por usuario/tenant" con un
 * índice único parcial, pero create-users-plan.use-case.ts hace el mismo
 * chequeo para el estado PENDIENTE (I) solo en código de aplicación (dos
 * lecturas separadas de la escritura, sin transacción ni lock) — hueco ya
 * anotado en context/domains/PLANS.md y confirmado explotable en dev:
 * 15 altas de plan disparadas en paralelo para la misma clienta produjeron
 * 2 filas `users_plans` pendientes reales, no solo una carrera teórica.
 *
 * Mismo patrón que el índice de "activo": un índice único parcial, no un
 * lock — más simple y protege cualquier camino de escritura futuro, no
 * solo este caso de uso puntual.
 */
export class AddUniquePendingPlanIndex1789395000000
  implements MigrationInterface
{
  name = 'AddUniquePendingPlanIndex1789395000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_one_pending_plan_per_user_tenant"
      ON users_plans(user_id, tenant_id)
      WHERE status = 'I' AND deleted_at IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_one_pending_plan_per_user_tenant"`,
    );
  }
}
