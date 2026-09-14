import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  EXERCISE_TYPE_REPOSITORY,
  ExerciseTypeRepositoryPort,
} from '../../domain/ports/exercise-type.repository.port';

@Injectable()
export class RemoveExerciseTypeUseCase {
  constructor(
    @Inject(EXERCISE_TYPE_REPOSITORY)
    private readonly exerciseTypeRepository: ExerciseTypeRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<null>> {
    try {
      const exerciseType = await this.exerciseTypeRepository.findById(id);
      if (!exerciseType) {
        throw new NotFoundException('Tipo de ejercicio no encontrado.');
      }

      await this.exerciseTypeRepository.deleteById(id);

      return new StandardResponse<null>(
        true,
        'Tipo de ejercicio eliminado con éxito.',
        null,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al eliminar el tipo de ejercicio.',
      );
    }
  }
}
