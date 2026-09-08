import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../../entities/tenant.entity';
import { TenantRepositoryPort } from '../../domain/ports/tenant.repository.port';

@Injectable()
export class TenantTypeOrmRepository implements TenantRepositoryPort {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
  ) {}

  save(tenant: Partial<Tenant>): Promise<Tenant> {
    return this.tenantRepository.save(tenant);
  }

  findAll(): Promise<Tenant[]> {
    return this.tenantRepository.find();
  }

  findById(id: string): Promise<Tenant | null> {
    return this.tenantRepository.findOne({ where: { id } });
  }

  findByCode(code: string): Promise<Tenant | null> {
    return this.tenantRepository.findOne({ where: { code } });
  }

  update(tenant: Tenant, changes: Partial<Tenant>): Promise<Tenant> {
    return this.tenantRepository.save({ ...tenant, ...changes });
  }

  async deleteById(id: string): Promise<void> {
    await this.tenantRepository.softDelete({ id });
  }
}
