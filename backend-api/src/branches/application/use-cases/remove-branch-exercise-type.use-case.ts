import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  BRANCH_REPOSITORY,
  BranchRepositoryPort,
} from '../../domain/ports/branch.repository.port';

@Injectable()
export class RemoveBranchExerciseTypeUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY)
    private readonly branchRepository: BranchRepositoryPort,
  ) {}

  async execute(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<StandardResponse<null>> {
    try {
      const existing = await this.branchRepository.findCapability(
        branchId,
        exerciseTypeId,
      );
      if (!existing?.isActive) {
        throw new NotFoundException(
          'Esta sucursal no ofrece ese tipo de ejercicio.',
        );
      }

      await this.branchRepository.removeExerciseType(branchId, exerciseTypeId);

      return new StandardResponse<null>(
        true,
        'Tipo de ejercicio deshabilitado en la sucursal.',
        null,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al deshabilitar el tipo de ejercicio.',
      );
    }
  }
}
