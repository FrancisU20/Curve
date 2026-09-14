import { Plan } from '../../entities/plan.entity';
import { PlanTypeAllocation } from '../../entities/plan-type-allocation.entity';

export const PLAN_REPOSITORY = Symbol('PLAN_REPOSITORY');

export interface PlanAllocationInput {
  // null/undefined = "cualquier tipo" (plan maestro, pool compartido).
  exerciseTypeId?: string | null;
  classesCount: number;
}

export interface PlanRepositoryPort {
  create(plan: Partial<Plan>): Plan;
  save(plan: Partial<Plan>): Promise<Plan>;
  findAll(tenantId?: string): Promise<Plan[]>;
  findById(id: string): Promise<Plan | null>;
  update(plan: Plan, changes: Partial<Plan>): Promise<Plan>;
  softRemove(plan: Plan): Promise<Plan>;
  replaceAllocations(
    planId: string,
    allocations: PlanAllocationInput[],
  ): Promise<PlanTypeAllocation[]>;
}
