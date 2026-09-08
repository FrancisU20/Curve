import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdateBranchDto } from '../../dto/update-branch.dto';
import { Branch } from '../../entities/branch.entity';
import {
  BRANCH_REPOSITORY,
  BranchRepositoryPort,
} from '../../domain/ports/branch.repository.port';

@Injectable()
export class UpdateBranchUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY)
    private readonly branchRepository: BranchRepositoryPort,
  ) {}

  async execute(
    id: string,
    dto: UpdateBranchDto,
  ): Promise<StandardResponse<Branch>> {
    try {
      const branch = await this.branchRepository.findById(id);
      if (!branch) {
        throw new NotFoundException('Sucursal no encontrada.');
      }

      const changes: Partial<Branch> = {};
      if (dto.name) changes.name = dto.name;
      if (dto.color !== undefined) changes.color = dto.color;
      if (dto.tenantId) changes.tenant = { id: dto.tenantId } as any;

      const updated = await this.branchRepository.update(branch, changes);

      return new StandardResponse<Branch>(
        true,
        'Sucursal actualizada con éxito.',
        updated,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al actualizar la sucursal.',
      );
    }
  }
}
