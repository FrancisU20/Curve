import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { Tenant } from '../../entities/tenant.entity';
import {
  TENANT_REPOSITORY,
  TenantRepositoryPort,
} from '../../domain/ports/tenant.repository.port';

@Injectable()
export class FindTenantUseCase {
  constructor(
    @Inject(TENANT_REPOSITORY)
    private readonly tenantRepository: TenantRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<Tenant>> {
    try {
      const tenant = await this.tenantRepository.findById(id);
      if (!tenant) {
        throw new NotFoundException('Tenant no encontrado.');
      }

      return new StandardResponse<Tenant>(
        true,
        'Tenant obtenido con éxito.',
        tenant,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al obtener el tenant.',
      );
    }
  }
}
