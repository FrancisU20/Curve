import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreatePaymentMethodDto } from '../../dto/create-payment-method.dto';
import { UpdatePaymentMethodDto } from '../../dto/update-payment-method.dto';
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

  create(paymentMethod: CreatePaymentMethodDto): PaymentMethod {
    return this.repository.create(paymentMethod);
  }

  save(paymentMethod: Partial<PaymentMethod>): Promise<PaymentMethod> {
    return this.repository.save(paymentMethod);
  }

  findAll(): Promise<PaymentMethod[]> {
    return this.repository.find();
  }

  findById(id: string): Promise<PaymentMethod | null> {
    return this.repository.findOne({ where: { id } });
  }

  update(
    paymentMethod: PaymentMethod,
    changes: UpdatePaymentMethodDto,
  ): Promise<PaymentMethod> {
    return this.repository.save({ ...paymentMethod, ...changes });
  }

  async deleteById(id: string): Promise<void> {
    await this.repository.delete({ id });
  }
}
