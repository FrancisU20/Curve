import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { Branch } from '../../entities/branch.entity';
import {
  BRANCH_REPOSITORY,
  BranchRepositoryPort,
} from '../../domain/ports/branch.repository.port';

@Injectable()
export class FindAllBranchesUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY)
    private readonly branchRepository: BranchRepositoryPort,
  ) {}

  async execute(tenantId?: string): Promise<StandardResponse<Branch[]>> {
    try {
      const branches = await this.branchRepository.findAll(tenantId);

      return new StandardResponse<Branch[]>(
        true,
        'Lista de sucursales obtenida con éxito.',
        branches,
        200,
      );
    } catch {
      throw new InternalServerErrorException(
        'Error interno al obtener las sucursales.',
      );
    }
  }
}
