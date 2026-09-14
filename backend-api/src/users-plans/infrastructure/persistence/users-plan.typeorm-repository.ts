import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, FindOptionsWhere, Repository } from 'typeorm';
import { Plan } from 'src/plans/entities/plan.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from '../../entities/users-plan.entity';
import { UsersPlanTypeConsumption } from '../../entities/users-plan-type-consumption.entity';
import {
  ConsumptionAllocationInput,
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
    @InjectRepository(UsersPlanTypeConsumption)
    private readonly consumptionRepository: Repository<UsersPlanTypeConsumption>,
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

  create(params: CreateUsersPlanParams): UsersPlan {
    return this.usersPlansRepository.create({
      user: params.user,
      plan: params.plan,
      tenant: params.plan.tenant,
      planStart: params.planStart,
      planEnd: params.planEnd,
      paymentPhoto: params.paymentPhoto,
      origin: params.origin,
      grantedBy: params.grantedBy,
    });
  }

  save(usersPlan: Partial<UsersPlan>): Promise<UsersPlan> {
    return this.usersPlansRepository.save(usersPlan);
  }

  async createConsumptionRows(
    usersPlanId: string,
    allocations: ConsumptionAllocationInput[],
  ): Promise<UsersPlanTypeConsumption[]> {
    const rows = allocations.map((allocation) =>
      this.consumptionRepository.create({
        usersPlan: { id: usersPlanId } as UsersPlan,
        exerciseType: allocation.exerciseTypeId
          ? ({ id: allocation.exerciseTypeId } as any)
          : null,
        allocatedClasses: allocation.classesCount,
        scheduledClasses: 0,
      }),
    );
    return this.consumptionRepository.save(rows);
  }

  async deleteConsumptionRows(usersPlanId: string): Promise<void> {
    await this.consumptionRepository.delete({
      usersPlan: { id: usersPlanId } as UsersPlan,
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
  ): Promise<UsersPlan> {
    return this.usersPlansRepository.save({
      ...usersPlan,
      ...changes,
      updatedAt: new Date(),
    });
  }

  async softDeleteById(id: string): Promise<void> {
    await this.usersPlansRepository.softDelete({ id });
  }
}
