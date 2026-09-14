import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentMethod } from '../../entities/payment-method.entity';
import { PaymentMethodRepositoryPort } from '../../domain/ports/payment-method.repository.port';

@Injectable()
export class PaymentMethodTypeOrmRepository
  implements PaymentMethodRepositoryPort
{
  constructor(
    @InjectRepository(PaymentMethod)
    private readonly repository: Repository<PaymentMethod>,
  ) {}

  create(paymentMethod: Partial<PaymentMethod>): PaymentMethod {
    return this.repository.create(paymentMethod);
  }

  save(paymentMethod: Partial<PaymentMethod>): Promise<PaymentMethod> {
    return this.repository.save(paymentMethod);
  }

  findAll(tenantId?: string): Promise<PaymentMethod[]> {
    return this.repository.find({
      where: tenantId ? { tenant: { id: tenantId } } : {},
      relations: ['tenant', 'bankDetails'],
    });
  }

  findById(id: string): Promise<PaymentMethod | null> {
    return this.repository.findOne({
      where: { id },
      relations: ['tenant', 'bankDetails'],
    });
  }

  update(
    paymentMethod: PaymentMethod,
    changes: Partial<PaymentMethod>,
  ): Promise<PaymentMethod> {
    return this.repository.save({ ...paymentMethod, ...changes });
  }

  async deleteById(id: string): Promise<void> {
    await this.repository.softDelete({ id });
  }
}
