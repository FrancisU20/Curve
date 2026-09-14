import { Plan } from 'src/plans/entities/plan.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from '../../entities/users-plan.entity';
import { UsersPlanTypeConsumption } from '../../entities/users-plan-type-consumption.entity';
import {
  UserPlanStatus,
  UserPlanOrigin,
} from 'src/common/constants/status.enum';

export interface UsersPlanFilters {
  status?: UserPlanStatus;
  userId?: string;
  tenantId?: string;
  planStartFrom?: string;
  planStartTo?: string;
}

export interface CreateUsersPlanParams {
  user: User;
  plan: Plan;
  planStart: Date;
  planEnd: Date;
  paymentPhoto: string | null;
  origin: UserPlanOrigin;
  grantedBy: User | null;
}

export interface ConsumptionAllocationInput {
  // null = "cualquier tipo" (compra de un plan maestro, pool compartido).
  exerciseTypeId: string | null;
  classesCount: number;
}

export const USERS_PLAN_REPOSITORY = Symbol('USERS_PLAN_REPOSITORY');

export interface UsersPlanRepositoryPort {
  findPlanById(planId: string): Promise<Plan | null>;
  findUserById(userId: string): Promise<User | null>;
  findByUserIdAndStatus(
    userId: string,
    status: UserPlanStatus,
    tenantId: string,
  ): Promise<UsersPlan | null>;
  create(params: CreateUsersPlanParams): UsersPlan;
  save(usersPlan: Partial<UsersPlan>): Promise<UsersPlan>;
  createConsumptionRows(
    usersPlanId: string,
    allocations: ConsumptionAllocationInput[],
  ): Promise<UsersPlanTypeConsumption[]>;
  deleteConsumptionRows(usersPlanId: string): Promise<void>;
  findByIdWithRelations(id: string): Promise<UsersPlan | null>;
  findAll(filters: UsersPlanFilters): Promise<UsersPlan[]>;
  update(usersPlan: UsersPlan, changes: Partial<UsersPlan>): Promise<UsersPlan>;
  softDeleteById(id: string): Promise<void>;
}
