import { FindOptionsWhere } from 'typeorm';
import { Plan } from 'src/plans/entities/plan.entity';
import { User } from 'src/users/entities/user.entity';
import { CreateUsersPlanDto } from '../../dto/create-users-plan.dto';
import { UpdateUsersPlanDto } from '../../dto/update-users-plan.dto';
import { UsersPlan } from '../../entities/users-plan.entity';

export const USERS_PLAN_REPOSITORY = Symbol('USERS_PLAN_REPOSITORY');

export interface UsersPlanRepositoryPort {
  findPlanById(planId: string): Promise<Plan | null>;
  findUserById(userId: string): Promise<User | null>;
  findByUserIdAndStatus(
    userId: string,
    status: UsersPlan['status'],
  ): Promise<UsersPlan | null>;
  create(
    createUsersPlanDto: CreateUsersPlanDto,
    user: User,
    plan: Plan,
    planStart: Date,
    planEnd: Date,
  ): UsersPlan;
  save(usersPlan: Partial<UsersPlan>): Promise<UsersPlan>;
  findByIdWithRelations(id: string): Promise<UsersPlan | null>;
  findAll(where: FindOptionsWhere<UsersPlan>): Promise<UsersPlan[]>;
  update(
    usersPlan: UsersPlan,
    updateUsersPlanDto: UpdateUsersPlanDto,
  ): Promise<UsersPlan>;
  deleteById(id: string): Promise<void>;
}
