import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { ExerciseTypesService } from './exercise-types.service';
import { ExerciseTypesController } from './exercise-types.controller';
import { ExerciseType } from './entities/exercise-type.entity';
import { EXERCISE_TYPE_REPOSITORY } from './domain/ports/exercise-type.repository.port';
import { ExerciseTypeTypeOrmRepository } from './infrastructure/persistence/exercise-type.typeorm-repository';
import {
  CreateExerciseTypeUseCase,
  FindAllExerciseTypesUseCase,
  FindExerciseTypeUseCase,
  UpdateExerciseTypeUseCase,
  RemoveExerciseTypeUseCase,
} from './application/use-cases';

@Module({
  imports: [TypeOrmModule.forFeature([ExerciseType])],
  controllers: [ExerciseTypesController],
  providers: [
    ExerciseTypesService,
    CreateExerciseTypeUseCase,
    FindAllExerciseTypesUseCase,
    FindExerciseTypeUseCase,
    UpdateExerciseTypeUseCase,
    RemoveExerciseTypeUseCase,
    TenantContextService,
    {
      provide: EXERCISE_TYPE_REPOSITORY,
      useClass: ExerciseTypeTypeOrmRepository,
    },
  ],
  exports: [EXERCISE_TYPE_REPOSITORY],
})
export class ExerciseTypesModule {}
