import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { Plan } from 'src/plans/entities/plan.entity';
import { User } from 'src/users/entities/user.entity';
import { CreateUsersPlanDto } from '../../dto/create-users-plan.dto';
import { UpdateUsersPlanDto } from '../../dto/update-users-plan.dto';
import { UsersPlan } from '../../entities/users-plan.entity';
import { UsersPlanRepositoryPort } from '../../domain/ports/users-plan.repository.port';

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
    createUsersPlanDto: CreateUsersPlanDto,
    user: User,
    plan: Plan,
    planStart: Date,
    planEnd: Date,
  ): UsersPlan {
    return this.usersPlansRepository.create({
      ...createUsersPlanDto,
      user,
      plan,
      planStart,
      planEnd,
      paymentPhoto: createUsersPlanDto.paymentPhoto,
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

  findAll(where: FindOptionsWhere<UsersPlan>): Promise<UsersPlan[]> {
    return this.usersPlansRepository.find({
      where,
      relations: ['user', 'plan'],
      order: { updatedAt: 'DESC' },
    });
  }

  update(
    usersPlan: UsersPlan,
    updateUsersPlanDto: UpdateUsersPlanDto,
  ): Promise<UsersPlan> {
    return this.usersPlansRepository.save({
      ...usersPlan,
      ...(updateUsersPlanDto.status && { status: updateUsersPlanDto.status }),
      ...(updateUsersPlanDto.planId && {
        plan: { id: updateUsersPlanDto.planId },
      }),
      ...(updateUsersPlanDto.planStart && {
        planStart: updateUsersPlanDto.planStart,
      }),
      ...(updateUsersPlanDto.planEnd && {
        planEnd: updateUsersPlanDto.planEnd,
      }),
      updatedAt: new Date(),
    });
  }

  async deleteById(id: string): Promise<void> {
    await this.usersPlansRepository.delete({ id });
  }
}
