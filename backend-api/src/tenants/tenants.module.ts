import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { TenantsService } from './tenants.service';
import { TenantsController } from './tenants.controller';
import { Tenant } from './entities/tenant.entity';
import { TENANT_REPOSITORY } from './domain/ports/tenant.repository.port';
import { TenantTypeOrmRepository } from './infrastructure/persistence/tenant.typeorm-repository';
import {
  CreateTenantUseCase,
  FindAllTenantsUseCase,
  FindTenantUseCase,
  UpdateTenantUseCase,
  RemoveTenantUseCase,
} from './application/use-cases';

@Module({
  imports: [TypeOrmModule.forFeature([Tenant])],
  controllers: [TenantsController],
  providers: [
    TenantsService,
    CreateTenantUseCase,
    FindAllTenantsUseCase,
    FindTenantUseCase,
    UpdateTenantUseCase,
    RemoveTenantUseCase,
    TenantContextService,
    {
      provide: TENANT_REPOSITORY,
      useClass: TenantTypeOrmRepository,
    },
  ],
  exports: [TENANT_REPOSITORY],
})
export class TenantsModule {}
