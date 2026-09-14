import { Module } from '@nestjs/common';
import { SchedulesService } from './schedules.service';
import { SchedulesController } from './schedules.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { Schedule } from './entities/schedule.entity';
import { BranchExerciseType } from 'src/branches/entities/branch-exercise-type.entity';
import { SCHEDULE_REPOSITORY } from './domain/ports/schedule.repository.port';
import { ScheduleTypeOrmRepository } from './infrastructure/persistence/schedule.typeorm-repository';
import {
  CreateScheduleUseCase,
  FindAllSchedulesUseCase,
  FindScheduleUseCase,
  RemoveScheduleUseCase,
  UpdateScheduleUseCase,
} from './application/use-cases';

@Module({
  imports: [TypeOrmModule.forFeature([Schedule, BranchExerciseType])],
  controllers: [SchedulesController],
  providers: [
    SchedulesService,
    CreateScheduleUseCase,
    FindAllSchedulesUseCase,
    FindScheduleUseCase,
    UpdateScheduleUseCase,
    RemoveScheduleUseCase,
    TenantContextService,
    {
      provide: SCHEDULE_REPOSITORY,
      useClass: ScheduleTypeOrmRepository,
    },
  ],
})
export class SchedulesModule {}
