import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, FindOptionsWhere, Repository } from 'typeorm';
import { Plan } from 'src/plans/entities/plan.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from '../../entities/users-plan.entity';
import {
  UsersPlanFilters,
  UsersPlanRepositoryPort,
} from '../../domain/ports/users-plan.repository.port';

@Injectable()
export class UsersPlanTypeOrmRepository implements UsersPlanRepositoryPort {
  constructor(
    @InjectRepository(UsersPlan)
    private readonly usersPlansRepository: Repository<UsersPlan>,
  ) {}

  findPlanById(planId: string): Promise<Plan | null> {
    return this.usersPlansRepository.manager.findOne(Plan, {
      where: { id: planId },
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
  ): Promise<UsersPlan | null> {
    return this.usersPlansRepository.findOne({
      where: {
        user: { id: userId },
        status,
      },
    });
  }

  create(
    user: User,
    plan: Plan,
    planStart: Date,
    planEnd: Date,
    paymentPhoto: string | null,
  ): UsersPlan {
    return this.usersPlansRepository.create({
      user,
      plan,
      planStart,
      planEnd,
      paymentPhoto,
    });
  }

  save(usersPlan: Partial<UsersPlan>): Promise<UsersPlan> {
    return this.usersPlansRepository.save(usersPlan);
  }

  findByIdWithRelations(id: string): Promise<UsersPlan | null> {
    return this.usersPlansRepository.findOne({
      where: { id },
      relations: ['user', 'plan'],
    });
  }

  findAll(filters: UsersPlanFilters): Promise<UsersPlan[]> {
    const where: FindOptionsWhere<UsersPlan> = {};
    if (filters.status) where.status = filters.status as any;
    if (filters.userId) where.user = { id: filters.userId };
    if (filters.planStartFrom && filters.planStartTo) {
      where.planStart = Between(
        filters.planStartFrom,
        filters.planStartTo,
      ) as any;
    }
    return this.usersPlansRepository.find({
      where,
      relations: ['user', 'plan'],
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

  async deleteById(id: string): Promise<void> {
    await this.usersPlansRepository.delete({ id });
  }
}
