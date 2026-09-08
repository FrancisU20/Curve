import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdateTenantDto } from '../../dto/update-tenant.dto';
import { Tenant } from '../../entities/tenant.entity';
import {
  TENANT_REPOSITORY,
  TenantRepositoryPort,
} from '../../domain/ports/tenant.repository.port';

@Injectable()
export class UpdateTenantUseCase {
  constructor(
    @Inject(TENANT_REPOSITORY)
    private readonly tenantRepository: TenantRepositoryPort,
  ) {}

  async execute(
    id: string,
    dto: UpdateTenantDto,
  ): Promise<StandardResponse<Tenant>> {
    try {
      const tenant = await this.tenantRepository.findById(id);
      if (!tenant) {
        throw new NotFoundException('Tenant no encontrado.');
      }

      const updated = await this.tenantRepository.update(tenant, dto);

      return new StandardResponse<Tenant>(
        true,
        'Tenant actualizado con éxito.',
        updated,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al actualizar el tenant.',
      );
    }
  }
}
