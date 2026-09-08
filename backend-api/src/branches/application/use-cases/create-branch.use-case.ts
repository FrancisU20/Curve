import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateBranchDto } from '../../dto/create-branch.dto';
import { Branch } from '../../entities/branch.entity';
import {
  BRANCH_REPOSITORY,
  BranchRepositoryPort,
} from '../../domain/ports/branch.repository.port';

@Injectable()
export class CreateBranchUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY)
    private readonly branchRepository: BranchRepositoryPort,
  ) {}

  async execute(dto: CreateBranchDto): Promise<StandardResponse<Branch>> {
    try {
      const saved = await this.branchRepository.save({
        tenant: { id: dto.tenantId } as any,
        name: dto.name,
        color: dto.color ?? null,
      });

      return new StandardResponse<Branch>(
        true,
        '¡Sucursal creada con éxito! 🎉',
        saved,
        201,
      );
    } catch {
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al crear la sucursal! 😱',
      );
    }
  }
}
