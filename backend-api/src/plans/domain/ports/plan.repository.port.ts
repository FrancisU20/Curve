import { Plan } from '../../entities/plan.entity';

export const PLAN_REPOSITORY = Symbol('PLAN_REPOSITORY');

export interface PlanAllocationInput {
  // null/undefined = "cualquier tipo" (plan maestro, pool compartido).
  exerciseTypeId?: string | null;
  classesCount: number;
}

export interface PlanRepositoryPort {
  create(
    plan: Partial<Plan>,
    allocations: PlanAllocationInput[],
  ): Promise<Plan>;
  findAll(tenantId?: string): Promise<Plan[]>;
  findById(id: string): Promise<Plan | null>;
  update(
    plan: Plan,
    changes: Partial<Plan>,
    allocations?: PlanAllocationInput[],
  ): Promise<Plan>;
  softRemove(plan: Plan): Promise<Plan>;
}
