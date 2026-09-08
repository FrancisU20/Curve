import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { ExerciseType } from '../../entities/exercise-type.entity';
import {
  EXERCISE_TYPE_REPOSITORY,
  ExerciseTypeRepositoryPort,
} from '../../domain/ports/exercise-type.repository.port';

@Injectable()
export class FindAllExerciseTypesUseCase {
  constructor(
    @Inject(EXERCISE_TYPE_REPOSITORY)
    private readonly exerciseTypeRepository: ExerciseTypeRepositoryPort,
  ) {}

  async execute(tenantId?: string): Promise<StandardResponse<ExerciseType[]>> {
    try {
      const exerciseTypes = await this.exerciseTypeRepository.findAll(tenantId);

      return new StandardResponse<ExerciseType[]>(
        true,
        'Lista de tipos de ejercicio obtenida con éxito.',
        exerciseTypes,
        200,
      );
    } catch {
      throw new InternalServerErrorException(
        'Error interno al obtener los tipos de ejercicio.',
      );
    }
  }
}
