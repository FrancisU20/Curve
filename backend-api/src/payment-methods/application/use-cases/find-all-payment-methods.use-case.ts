import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { PaymentMethod } from '../../entities/payment-method.entity';
import {
  PAYMENT_METHOD_REPOSITORY,
  PaymentMethodRepositoryPort,
} from '../../domain/ports/payment-method.repository.port';

@Injectable()
export class FindAllPaymentMethodsUseCase {
  constructor(
    @Inject(PAYMENT_METHOD_REPOSITORY)
    private readonly paymentMethodRepository: PaymentMethodRepositoryPort,
  ) {}

  async execute(tenantId?: string): Promise<StandardResponse<PaymentMethod[]>> {
    try {
      const paymentMethods =
        await this.paymentMethodRepository.findAll(tenantId);

      return new StandardResponse<PaymentMethod[]>(
        true,
        '¡Métodos de pago encontrados! 🎉',
        paymentMethods,
        200,
      );
    } catch {
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al buscar los métodos de pago! 😱',
      );
    }
  }
}
