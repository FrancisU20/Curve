import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { BranchExerciseType } from '../../entities/branch-exercise-type.entity';
import {
  BRANCH_REPOSITORY,
  BranchRepositoryPort,
} from '../../domain/ports/branch.repository.port';

@Injectable()
export class AddBranchExerciseTypeUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY)
    private readonly branchRepository: BranchRepositoryPort,
  ) {}

  async execute(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<StandardResponse<BranchExerciseType>> {
    try {
      const branch = await this.branchRepository.findById(branchId);
      if (!branch) {
        throw new NotFoundException('Sucursal no encontrada.');
      }

      const existing = await this.branchRepository.findCapability(
        branchId,
        exerciseTypeId,
      );
      if (existing?.isActive) {
        throw new BadRequestException(
          '¡Esta sucursal ya ofrece ese tipo de ejercicio! 😱',
        );
      }

      const capability = await this.branchRepository.addExerciseType(
        branchId,
        exerciseTypeId,
      );

      return new StandardResponse<BranchExerciseType>(
        true,
        '¡Tipo de ejercicio habilitado en la sucursal! 🎉',
        capability,
        201,
      );
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      )
        throw error;
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al habilitar el tipo de ejercicio! 😱',
      );
    }
  }
}
