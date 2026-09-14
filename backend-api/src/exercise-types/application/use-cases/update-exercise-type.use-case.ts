import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdateExerciseTypeDto } from '../../dto/update-exercise-type.dto';
import { ExerciseType } from '../../entities/exercise-type.entity';
import {
  EXERCISE_TYPE_REPOSITORY,
  ExerciseTypeRepositoryPort,
} from '../../domain/ports/exercise-type.repository.port';

@Injectable()
export class UpdateExerciseTypeUseCase {
  constructor(
    @Inject(EXERCISE_TYPE_REPOSITORY)
    private readonly exerciseTypeRepository: ExerciseTypeRepositoryPort,
  ) {}

  async execute(
    id: string,
    dto: UpdateExerciseTypeDto,
  ): Promise<StandardResponse<ExerciseType>> {
    try {
      const exerciseType = await this.exerciseTypeRepository.findById(id);
      if (!exerciseType) {
        throw new NotFoundException('Tipo de ejercicio no encontrado.');
      }

      const changes: Partial<ExerciseType> = {};
      if (dto.code) changes.code = dto.code;
      if (dto.name) changes.name = dto.name;
      if (dto.color !== undefined) changes.color = dto.color;
      if (dto.tenantId) changes.tenant = { id: dto.tenantId } as any;

      const updated = await this.exerciseTypeRepository.update(
        exerciseType,
        changes,
      );

      return new StandardResponse<ExerciseType>(
        true,
        'Tipo de ejercicio actualizado con éxito.',
        updated,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al actualizar el tipo de ejercicio.',
      );
    }
  }
}
