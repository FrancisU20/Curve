import { Injectable } from '@nestjs/common';
import { CreatePaymentMethodDto } from './dto/create-payment-method.dto';
import { UpdatePaymentMethodDto } from './dto/update-payment-method.dto';
import { PaymentMethod } from './entities/payment-method.entity';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  CreatePaymentMethodUseCase,
  FindAllPaymentMethodsUseCase,
  FindPaymentMethodUseCase,
  RemovePaymentMethodUseCase,
  UpdatePaymentMethodUseCase,
} from './application/use-cases';

@Injectable()
export class PaymentMethodsService {
  constructor(
    private readonly createPaymentMethodUseCase: CreatePaymentMethodUseCase,
    private readonly findAllPaymentMethodsUseCase: FindAllPaymentMethodsUseCase,
    private readonly findPaymentMethodUseCase: FindPaymentMethodUseCase,
    private readonly updatePaymentMethodUseCase: UpdatePaymentMethodUseCase,
    private readonly removePaymentMethodUseCase: RemovePaymentMethodUseCase,
  ) {}

  async create(
    createPaymentMethodDto: CreatePaymentMethodDto,
  ): Promise<StandardResponse<PaymentMethod[]>> {
    return this.createPaymentMethodUseCase.execute(createPaymentMethodDto);
  }

  async findAll(tenantId?: string): Promise<StandardResponse<PaymentMethod[]>> {
    return this.findAllPaymentMethodsUseCase.execute(tenantId);
  }

  async findOne(id: string): Promise<StandardResponse<PaymentMethod>> {
    return this.findPaymentMethodUseCase.execute(id);
  }

  async update(
    id: string,
    updatePaymentMethodDto: UpdatePaymentMethodDto,
  ): Promise<StandardResponse<PaymentMethod>> {
    return this.updatePaymentMethodUseCase.execute(id, updatePaymentMethodDto);
  }

  async remove(id: string): Promise<StandardResponse<PaymentMethod>> {
    return this.removePaymentMethodUseCase.execute(id);
  }
}
