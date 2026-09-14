import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { Tenant } from '../../entities/tenant.entity';
import {
  TENANT_REPOSITORY,
  TenantRepositoryPort,
} from '../../domain/ports/tenant.repository.port';

@Injectable()
export class FindAllTenantsUseCase {
  constructor(
    @Inject(TENANT_REPOSITORY)
    private readonly tenantRepository: TenantRepositoryPort,
  ) {}

  async execute(): Promise<StandardResponse<Tenant[]>> {
    try {
      const tenants = await this.tenantRepository.findAll();

      return new StandardResponse<Tenant[]>(
        true,
        'Lista de tenants obtenida con éxito.',
        tenants,
        200,
      );
    } catch {
      throw new InternalServerErrorException(
        'Error interno al obtener los tenants.',
      );
    }
  }
}
