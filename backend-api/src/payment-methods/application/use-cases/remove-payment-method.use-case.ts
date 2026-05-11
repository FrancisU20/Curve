import { Inject, Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { PaymentMethod } from '../../entities/payment-method.entity';
import {
  PAYMENT_METHOD_REPOSITORY,
  PaymentMethodRepositoryPort,
} from '../../domain/ports/payment-method.repository.port';

@Injectable()
export class RemovePaymentMethodUseCase {
  constructor(
    @Inject(PAYMENT_METHOD_REPOSITORY)
    private readonly paymentMethodRepository: PaymentMethodRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<PaymentMethod>> {
    try {
      const paymentMethod = await this.paymentMethodRepository.findById(id);

      if (!paymentMethod) {
        return new StandardResponse<PaymentMethod>(
          false,
          '¡Método de pago no encontrado! 😱',
          null,
          404,
        );
      }

      await this.paymentMethodRepository.deleteById(id);

      return new StandardResponse<PaymentMethod>(
        true,
        '¡Método de pago eliminado con éxito! 🎉',
        paymentMethod,
        200,
      );
    } catch (error) {
      return new StandardResponse<PaymentMethod>(
        false,
        '¡Ha ocurrido un error al eliminar el método de pago! 😱',
        null,
        500,
        error,
      );
    }
  }
}
