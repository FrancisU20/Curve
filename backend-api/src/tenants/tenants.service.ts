import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { Tenant } from './entities/tenant.entity';
import {
  CreateTenantUseCase,
  FindAllTenantsUseCase,
  FindTenantUseCase,
  UpdateTenantUseCase,
  RemoveTenantUseCase,
} from './application/use-cases';

@Injectable()
export class TenantsService {
  constructor(
    private readonly createTenantUseCase: CreateTenantUseCase,
    private readonly findAllTenantsUseCase: FindAllTenantsUseCase,
    private readonly findTenantUseCase: FindTenantUseCase,
    private readonly updateTenantUseCase: UpdateTenantUseCase,
    private readonly removeTenantUseCase: RemoveTenantUseCase,
  ) {}

  create(dto: CreateTenantDto): Promise<StandardResponse<Tenant>> {
    return this.createTenantUseCase.execute(dto);
  }

  findAll(): Promise<StandardResponse<Tenant[]>> {
    return this.findAllTenantsUseCase.execute();
  }

  findOne(id: string): Promise<StandardResponse<Tenant>> {
    return this.findTenantUseCase.execute(id);
  }

  update(id: string, dto: UpdateTenantDto): Promise<StandardResponse<Tenant>> {
    return this.updateTenantUseCase.execute(id, dto);
  }

  remove(id: string): Promise<StandardResponse<null>> {
    return this.removeTenantUseCase.execute(id);
  }
}
