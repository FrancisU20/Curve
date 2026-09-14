import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { ExerciseType } from '../../entities/exercise-type.entity';
import {
  EXERCISE_TYPE_REPOSITORY,
  ExerciseTypeRepositoryPort,
} from '../../domain/ports/exercise-type.repository.port';

@Injectable()
export class FindExerciseTypeUseCase {
  constructor(
    @Inject(EXERCISE_TYPE_REPOSITORY)
    private readonly exerciseTypeRepository: ExerciseTypeRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<ExerciseType>> {
    try {
      const exerciseType = await this.exerciseTypeRepository.findById(id);
      if (!exerciseType) {
        throw new NotFoundException('Tipo de ejercicio no encontrado.');
      }

      return new StandardResponse<ExerciseType>(
        true,
        'Tipo de ejercicio obtenido con éxito.',
        exerciseType,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al obtener el tipo de ejercicio.',
      );
    }
  }
}
