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
export class RemoveBranchUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY)
    private readonly branchRepository: BranchRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<null>> {
    try {
      const branch = await this.branchRepository.findById(id);
      if (!branch) {
        throw new NotFoundException('Sucursal no encontrada.');
      }

      await this.branchRepository.deleteById(id);

      return new StandardResponse<null>(
        true,
        'Sucursal eliminada con éxito.',
        null,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al eliminar la sucursal.',
      );
    }
  }
}
