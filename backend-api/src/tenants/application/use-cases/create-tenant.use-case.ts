import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateTenantDto } from '../../dto/create-tenant.dto';
import { Tenant } from '../../entities/tenant.entity';
import {
  TENANT_REPOSITORY,
  TenantRepositoryPort,
} from '../../domain/ports/tenant.repository.port';

@Injectable()
export class CreateTenantUseCase {
  constructor(
    @Inject(TENANT_REPOSITORY)
    private readonly tenantRepository: TenantRepositoryPort,
  ) {}

  async execute(dto: CreateTenantDto): Promise<StandardResponse<Tenant>> {
    try {
      const existing = await this.tenantRepository.findByCode(dto.code);
      if (existing) {
        throw new BadRequestException(
          '¡Ya existe un tenant con ese código! 😱',
        );
      }

      const saved = await this.tenantRepository.save(dto);

      return new StandardResponse<Tenant>(
        true,
        '¡Tenant creado con éxito! 🎉',
        saved,
        201,
      );
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      // Respaldo del unique de Tenant.code contra el mismo chequeo sin lock
      // de más arriba.
      if (error?.code === '23505') {
        throw new BadRequestException(
          '¡Ya existe un tenant con ese código! 😱',
        );
      }
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al crear el tenant! 😱',
      );
    }
  }
}
