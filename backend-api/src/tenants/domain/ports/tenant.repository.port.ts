import { Tenant } from '../../entities/tenant.entity';

export const TENANT_REPOSITORY = Symbol('TENANT_REPOSITORY');

export interface TenantRepositoryPort {
  save(tenant: Partial<Tenant>): Promise<Tenant>;
  findAll(): Promise<Tenant[]>;
  findById(id: string): Promise<Tenant | null>;
  findByCode(code: string): Promise<Tenant | null>;
  update(tenant: Tenant, changes: Partial<Tenant>): Promise<Tenant>;
  deleteById(id: string): Promise<void>;
}
