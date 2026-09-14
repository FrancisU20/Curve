import { PaymentMethod } from '../../entities/payment-method.entity';

export const PAYMENT_METHOD_REPOSITORY = Symbol('PAYMENT_METHOD_REPOSITORY');

export interface PaymentMethodRepositoryPort {
  create(paymentMethod: Partial<PaymentMethod>): PaymentMethod;
  save(paymentMethod: Partial<PaymentMethod>): Promise<PaymentMethod>;
  findAll(tenantId?: string): Promise<PaymentMethod[]>;
  findById(id: string): Promise<PaymentMethod | null>;
  update(
    paymentMethod: PaymentMethod,
    changes: Partial<PaymentMethod>,
  ): Promise<PaymentMethod>;
  deleteById(id: string): Promise<void>;
}
