import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  TENANT_REPOSITORY,
  TenantRepositoryPort,
} from '../../domain/ports/tenant.repository.port';

@Injectable()
export class RemoveTenantUseCase {
  constructor(
    @Inject(TENANT_REPOSITORY)
    private readonly tenantRepository: TenantRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<null>> {
    try {
      const tenant = await this.tenantRepository.findById(id);
      if (!tenant) {
        throw new NotFoundException('Tenant no encontrado.');
      }

      await this.tenantRepository.deleteById(id);

      return new StandardResponse<null>(
        true,
        'Tenant eliminado con éxito.',
        null,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Error interno al eliminar el tenant.',
      );
    }
  }
}
