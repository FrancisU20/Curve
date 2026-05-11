import { CreatePlanDto } from '../../dto/create-plan.dto';
import { UpdatePlanDto } from '../../dto/update-plan.dto';
import { Plan } from '../../entities/plan.entity';

export const PLAN_REPOSITORY = Symbol('PLAN_REPOSITORY');

export interface PlanRepositoryPort {
  create(plan: CreatePlanDto): Plan;
  save(plan: Partial<Plan>): Promise<Plan>;
  findAll(): Promise<Plan[]>;
  findById(id: string): Promise<Plan | null>;
  update(plan: Plan, changes: UpdatePlanDto): Promise<Plan>;
  remove(plan: Plan): Promise<Plan>;
}
