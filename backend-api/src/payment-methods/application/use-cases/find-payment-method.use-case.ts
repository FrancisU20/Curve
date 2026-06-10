import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { PaymentMethod } from '../../entities/payment-method.entity';
import {
  PAYMENT_METHOD_REPOSITORY,
  PaymentMethodRepositoryPort,
} from '../../domain/ports/payment-method.repository.port';

@Injectable()
export class FindPaymentMethodUseCase {
  constructor(
    @Inject(PAYMENT_METHOD_REPOSITORY)
    private readonly paymentMethodRepository: PaymentMethodRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<PaymentMethod>> {
    try {
      const paymentMethod = await this.paymentMethodRepository.findById(id);

      if (!paymentMethod) {
        throw new NotFoundException('¡Método de pago no encontrado! 😱');
      }

      return new StandardResponse<PaymentMethod>(
        true,
        '¡Método de pago encontrado! 🎉',
        paymentMethod,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al buscar el método de pago! 😱',
      );
    }
  }
}
