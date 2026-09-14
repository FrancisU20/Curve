import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { Branch } from '../../entities/branch.entity';
import {
  BRANCH_REPOSITORY,
  BranchRepositoryPort,
} from '../../domain/ports/branch.repository.port';

@Injectable()
export class FindBranchUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY)
    private readonly branchRepository: BranchRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<Branch>> {
    try {
      const branch = await this.branchRepository.findById(id);
      if (!branch) {
        throw new NotFoundException('Sucursal no encontrada.');
      }

      return new StandardResponse<Branch>(
        true,
        'Sucursal obtenida con éxito.',
        branch,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al obtener la sucursal.',
      );
    }
  }
}
