import { Plan } from 'src/plans/entities/plan.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from '../../entities/users-plan.entity';
import { UserPlanStatus } from 'src/common/constants/status.enum';

export interface UsersPlanFilters {
  status?: UserPlanStatus;
  userId?: string;
  planStartFrom?: string;
  planStartTo?: string;
}

export const USERS_PLAN_REPOSITORY = Symbol('USERS_PLAN_REPOSITORY');

export interface UsersPlanRepositoryPort {
  findPlanById(planId: string): Promise<Plan | null>;
  findUserById(userId: string): Promise<User | null>;
  findByUserIdAndStatus(
    userId: string,
    status: UserPlanStatus,
  ): Promise<UsersPlan | null>;
  create(
    user: User,
    plan: Plan,
    planStart: Date,
    planEnd: Date,
    paymentPhoto: string | null,
  ): UsersPlan;
  save(usersPlan: Partial<UsersPlan>): Promise<UsersPlan>;
  findByIdWithRelations(id: string): Promise<UsersPlan | null>;
  findAll(filters: UsersPlanFilters): Promise<UsersPlan[]>;
  update(usersPlan: UsersPlan, changes: Partial<UsersPlan>): Promise<UsersPlan>;
  deleteById(id: string): Promise<void>;
}
