import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { BranchExerciseType } from '../../entities/branch-exercise-type.entity';
import {
  BRANCH_REPOSITORY,
  BranchRepositoryPort,
} from '../../domain/ports/branch.repository.port';

@Injectable()
export class FindBranchExerciseTypesUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY)
    private readonly branchRepository: BranchRepositoryPort,
  ) {}

  async execute(
    branchId: string,
  ): Promise<StandardResponse<BranchExerciseType[]>> {
    try {
      const capabilities =
        await this.branchRepository.findExerciseTypesByBranch(branchId);

      return new StandardResponse<BranchExerciseType[]>(
        true,
        'Tipos de ejercicio de la sucursal obtenidos con éxito.',
        capabilities,
        200,
      );
    } catch {
      throw new InternalServerErrorException(
        'Error interno al obtener los tipos de ejercicio de la sucursal.',
      );
    }
  }
}
