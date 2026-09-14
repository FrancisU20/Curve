import { Module } from '@nestjs/common';
import { UsersPlansService } from './users-plans.service';
import { UsersPlansController } from './users-plans.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { UsersPlan } from './entities/users-plan.entity';
import { UsersPlanTypeConsumption } from './entities/users-plan-type-consumption.entity';
import { USERS_PLAN_REPOSITORY } from './domain/ports/users-plan.repository.port';
import { UsersPlanTypeOrmRepository } from './infrastructure/persistence/users-plan.typeorm-repository';
import {
  CreateUsersPlanUseCase,
  FindAllUsersPlansUseCase,
  FindUsersPlanUseCase,
  RemoveUsersPlanUseCase,
  UpdateUsersPlanUseCase,
} from './application/use-cases';

@Module({
  imports: [TypeOrmModule.forFeature([UsersPlan, UsersPlanTypeConsumption])],
  controllers: [UsersPlansController],
  providers: [
    UsersPlansService,
    CreateUsersPlanUseCase,
    FindAllUsersPlansUseCase,
    FindUsersPlanUseCase,
    UpdateUsersPlanUseCase,
    RemoveUsersPlanUseCase,
    TenantContextService,
    {
      provide: USERS_PLAN_REPOSITORY,
      useClass: UsersPlanTypeOrmRepository,
    },
  ],
})
export class UsersPlansModule {}
