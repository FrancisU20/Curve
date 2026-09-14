import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Tenant } from '../../entities/tenant.entity';
import { TenantRepositoryPort } from '../../domain/ports/tenant.repository.port';
import { cascadeSoftDeleteTenant } from 'src/common/persistence/tenancy-cascade-soft-delete.util';

@Injectable()
export class TenantTypeOrmRepository implements TenantRepositoryPort {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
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
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await queryRunner.manager.getRepository(Tenant).softDelete({ id });
      await cascadeSoftDeleteTenant(queryRunner, id);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
