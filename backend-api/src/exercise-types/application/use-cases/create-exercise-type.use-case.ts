import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateExerciseTypeDto } from '../../dto/create-exercise-type.dto';
import { ExerciseType } from '../../entities/exercise-type.entity';
import {
  EXERCISE_TYPE_REPOSITORY,
  ExerciseTypeRepositoryPort,
} from '../../domain/ports/exercise-type.repository.port';

@Injectable()
export class CreateExerciseTypeUseCase {
  constructor(
    @Inject(EXERCISE_TYPE_REPOSITORY)
    private readonly exerciseTypeRepository: ExerciseTypeRepositoryPort,
  ) {}

  async execute(
    dto: CreateExerciseTypeDto,
  ): Promise<StandardResponse<ExerciseType>> {
    try {
      const existing = await this.exerciseTypeRepository.findByTenantAndCode(
        dto.tenantId,
        dto.code,
      );
      if (existing) {
        throw new BadRequestException(
          '¡Este tenant ya tiene un tipo de ejercicio con ese código! 😱',
        );
      }

      const saved = await this.exerciseTypeRepository.save({
        tenant: { id: dto.tenantId } as any,
        code: dto.code,
        name: dto.name,
        color: dto.color ?? null,
      });

      return new StandardResponse<ExerciseType>(
        true,
        '¡Tipo de ejercicio creado con éxito! 🎉',
        saved,
        201,
      );
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      // Respaldo de UQ_exercise_type_tenant_code (1788400000000) contra el
      // mismo chequeo sin lock de más arriba.
      if (error?.code === '23505') {
        throw new BadRequestException(
          '¡Este tenant ya tiene un tipo de ejercicio con ese código! 😱',
        );
      }
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al crear el tipo de ejercicio! 😱',
      );
    }
  }
}
