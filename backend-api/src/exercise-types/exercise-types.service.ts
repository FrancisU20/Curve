import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateExerciseTypeDto } from './dto/create-exercise-type.dto';
import { UpdateExerciseTypeDto } from './dto/update-exercise-type.dto';
import { ExerciseType } from './entities/exercise-type.entity';
import {
  CreateExerciseTypeUseCase,
  FindAllExerciseTypesUseCase,
  FindExerciseTypeUseCase,
  UpdateExerciseTypeUseCase,
  RemoveExerciseTypeUseCase,
} from './application/use-cases';

@Injectable()
export class ExerciseTypesService {
  constructor(
    private readonly createExerciseTypeUseCase: CreateExerciseTypeUseCase,
    private readonly findAllExerciseTypesUseCase: FindAllExerciseTypesUseCase,
    private readonly findExerciseTypeUseCase: FindExerciseTypeUseCase,
    private readonly updateExerciseTypeUseCase: UpdateExerciseTypeUseCase,
    private readonly removeExerciseTypeUseCase: RemoveExerciseTypeUseCase,
  ) {}

  create(dto: CreateExerciseTypeDto): Promise<StandardResponse<ExerciseType>> {
    return this.createExerciseTypeUseCase.execute(dto);
  }

  findAll(tenantId?: string): Promise<StandardResponse<ExerciseType[]>> {
    return this.findAllExerciseTypesUseCase.execute(tenantId);
  }

  findOne(id: string): Promise<StandardResponse<ExerciseType>> {
    return this.findExerciseTypeUseCase.execute(id);
  }

  update(
    id: string,
    dto: UpdateExerciseTypeDto,
  ): Promise<StandardResponse<ExerciseType>> {
    return this.updateExerciseTypeUseCase.execute(id, dto);
  }

  remove(id: string): Promise<StandardResponse<null>> {
    return this.removeExerciseTypeUseCase.execute(id);
  }
}
