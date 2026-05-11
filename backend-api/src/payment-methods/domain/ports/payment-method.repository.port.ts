import { CreatePaymentMethodDto } from '../../dto/create-payment-method.dto';
import { UpdatePaymentMethodDto } from '../../dto/update-payment-method.dto';
import { PaymentMethod } from '../../entities/payment-method.entity';

export const PAYMENT_METHOD_REPOSITORY = Symbol('PAYMENT_METHOD_REPOSITORY');

export interface PaymentMethodRepositoryPort {
  create(paymentMethod: CreatePaymentMethodDto): PaymentMethod;
  save(paymentMethod: Partial<PaymentMethod>): Promise<PaymentMethod>;
  findAll(): Promise<PaymentMethod[]>;
  findById(id: string): Promise<PaymentMethod | null>;
  update(
    paymentMethod: PaymentMethod,
    changes: UpdatePaymentMethodDto,
  ): Promise<PaymentMethod>;
  deleteById(id: string): Promise<void>;
}
