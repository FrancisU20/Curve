import { Module } from '@nestjs/common';
import { PlansService } from './plans.service';
import { PlansController } from './plans.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { Plan } from './entities/plan.entity';
import { PlanTypeAllocation } from './entities/plan-type-allocation.entity';
import { PLAN_REPOSITORY } from './domain/ports/plan.repository.port';
import { PlanTypeOrmRepository } from './infrastructure/persistence/plan.typeorm-repository';
import {
  CreatePlanUseCase,
  FindAllPlansUseCase,
  FindPlanUseCase,
  RemovePlanUseCase,
  UpdatePlanUseCase,
} from './application/use-cases';

@Module({
  imports: [TypeOrmModule.forFeature([Plan, PlanTypeAllocation])],
  controllers: [PlansController],
  providers: [
    PlansService,
    CreatePlanUseCase,
    FindAllPlansUseCase,
    FindPlanUseCase,
    UpdatePlanUseCase,
    RemovePlanUseCase,
    TenantContextService,
    {
      provide: PLAN_REPOSITORY,
      useClass: PlanTypeOrmRepository,
    },
  ],
})
export class PlansModule {}
