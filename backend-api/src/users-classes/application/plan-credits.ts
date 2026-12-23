import { EntityManager } from 'typeorm';
import { UsersPlanTypeConsumption } from 'src/users-plans/entities/users-plan-type-consumption.entity';

export class PlanCredits {
  private constructor(
    private readonly manager: EntityManager,
    private readonly rows: UsersPlanTypeConsumption[],
    private readonly matched: UsersPlanTypeConsumption | undefined,
  ) {}

  // Primero busca el cupo específico de este tipo; si el plan es
  // "maestro" (pool compartido) no tendrá fila por tipo, sino una única
  // fila comodín (exerciseType null) que cubre cualquier clase.
  static async load(
    manager: EntityManager,
    planId: string,
    exerciseTypeId: string,
  ): Promise<PlanCredits> {
    const rows = await manager.getRepository(UsersPlanTypeConsumption).find({
      where: { usersPlan: { id: planId } },
      relations: ['exerciseType'],
    });
    const matched =
      rows.find((row) => row.exerciseType?.id === exerciseTypeId) ??
      rows.find((row) => row.exerciseType === null);

    return new PlanCredits(manager, rows, matched);
  }

  get coversType(): boolean {
    return this.matched !== undefined;
  }

  get hasAvailable(): boolean {
    return this.matched.scheduledClasses < this.matched.allocatedClasses;
  }

  get hasUsed(): boolean {
    return this.matched?.scheduledClasses > 0;
  }

  get allExhausted(): boolean {
    return this.rows.every(
      (row) => row.scheduledClasses >= row.allocatedClasses,
    );
  }

  async consume(): Promise<void> {
    await this.shift(1);
  }

  async restore(): Promise<void> {
    await this.shift(-1);
  }

  private async shift(amount: number): Promise<void> {
    this.matched.scheduledClasses += amount;
    await this.manager
      .getRepository(UsersPlanTypeConsumption)
      .update(this.matched.id, {
        scheduledClasses: this.matched.scheduledClasses,
      });
  }
}
