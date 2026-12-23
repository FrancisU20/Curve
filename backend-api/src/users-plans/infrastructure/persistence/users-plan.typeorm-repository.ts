import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, EntityManager, FindOptionsWhere, Repository } from 'typeorm';
import { Plan } from 'src/plans/entities/plan.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from '../../entities/users-plan.entity';
import { UsersPlanTypeConsumption } from '../../entities/users-plan-type-consumption.entity';
import {
  CreateUsersPlanParams,
  UsersPlanFilters,
  UsersPlanRepositoryPort,
} from '../../domain/ports/users-plan.repository.port';

const USERS_PLAN_RELATIONS = [
  'user',
  'plan',
  'tenant',
  'grantedBy',
  'consumption',
  'consumption.exerciseType',
];

@Injectable()
export class UsersPlanTypeOrmRepository implements UsersPlanRepositoryPort {
  constructor(
    @InjectRepository(UsersPlan)
    private readonly usersPlansRepository: Repository<UsersPlan>,
  ) {}

  findPlanById(planId: string): Promise<Plan | null> {
    return this.usersPlansRepository.manager.findOne(Plan, {
      where: { id: planId },
      relations: ['tenant', 'allocations', 'allocations.exerciseType'],
    });
  }

  findUserById(userId: string): Promise<User | null> {
    return this.usersPlansRepository.manager.findOne(User, {
      where: { id: userId },
    });
  }

  findByUserIdAndStatus(
    userId: string,
    status: UsersPlan['status'],
    tenantId: string,
  ): Promise<UsersPlan | null> {
    return this.usersPlansRepository.findOne({
      where: {
        user: { id: userId },
        status,
        tenant: { id: tenantId },
      },
    });
  }

  create({ plan, ...params }: CreateUsersPlanParams): Promise<UsersPlan> {
    return this.usersPlansRepository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(UsersPlan);
      const usersPlan = await repository.save(
        repository.create({ ...params, plan, tenant: plan.tenant }),
      );
      await this.saveCredits(manager, usersPlan.id, plan);
      return usersPlan;
    });
  }

  findByIdWithRelations(id: string): Promise<UsersPlan | null> {
    return this.usersPlansRepository.findOne({
      where: { id },
      relations: USERS_PLAN_RELATIONS,
    });
  }

  findAll(filters: UsersPlanFilters): Promise<UsersPlan[]> {
    const where: FindOptionsWhere<UsersPlan> = {};
    if (filters.status) where.status = filters.status as any;
    if (filters.userId) where.user = { id: filters.userId };
    if (filters.tenantId) where.tenant = { id: filters.tenantId };
    if (filters.planStartFrom && filters.planStartTo) {
      where.planStart = Between(
        filters.planStartFrom,
        filters.planStartTo,
      ) as any;
    }
    return this.usersPlansRepository.find({
      where,
      relations: USERS_PLAN_RELATIONS,
      order: { updatedAt: 'DESC' },
    });
  }

  update(
    usersPlan: UsersPlan,
    changes: Partial<UsersPlan>,
    newPlan?: Plan,
  ): Promise<UsersPlan> {
    const updates = {
      ...changes,
      ...(newPlan && { plan: newPlan }),
      updatedAt: new Date(),
    };
    return this.usersPlansRepository.manager.transaction(async (manager) => {
      await manager
        .getRepository(UsersPlan)
        .save({ id: usersPlan.id, ...updates });
      if (newPlan) {
        await manager
          .getRepository(UsersPlanTypeConsumption)
          .delete({ usersPlan: { id: usersPlan.id } });
        await this.saveCredits(manager, usersPlan.id, newPlan);
      }
      return { ...usersPlan, ...updates };
    });
  }

  async softDeleteById(id: string): Promise<void> {
    await this.usersPlansRepository.softDelete({ id });
  }

  private async saveCredits(
    manager: EntityManager,
    usersPlanId: string,
    { allocations }: Plan,
  ): Promise<void> {
    const repository = manager.getRepository(UsersPlanTypeConsumption);
    await repository.save(
      allocations.map(({ exerciseType, classesCount }) =>
        repository.create({
          usersPlan: { id: usersPlanId },
          exerciseType: exerciseType && { id: exerciseType.id },
          allocatedClasses: classesCount,
          scheduledClasses: 0,
        }),
      ),
    );
  }
}
