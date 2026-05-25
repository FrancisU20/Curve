import { Plan } from '../../entities/plan.entity';

export const PLAN_REPOSITORY = Symbol('PLAN_REPOSITORY');

export interface PlanRepositoryPort {
  create(plan: Partial<Plan>): Plan;
  save(plan: Partial<Plan>): Promise<Plan>;
  findAll(): Promise<Plan[]>;
  findById(id: string): Promise<Plan | null>;
  update(plan: Plan, changes: Partial<Plan>): Promise<Plan>;
  remove(plan: Plan): Promise<Plan>;
}
