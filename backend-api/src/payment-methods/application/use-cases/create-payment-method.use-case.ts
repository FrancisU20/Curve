import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreatePaymentMethodDto } from '../../dto/create-payment-method.dto';
import { PaymentMethod } from '../../entities/payment-method.entity';
import {
  PAYMENT_METHOD_REPOSITORY,
  PaymentMethodRepositoryPort,
} from '../../domain/ports/payment-method.repository.port';

@Injectable()
export class CreatePaymentMethodUseCase {
  constructor(
    @Inject(PAYMENT_METHOD_REPOSITORY)
    private readonly paymentMethodRepository: PaymentMethodRepositoryPort,
  ) {}

  async execute(
    createPaymentMethodDto: CreatePaymentMethodDto,
  ): Promise<StandardResponse<PaymentMethod[]>> {
    try {
      const { tenantId, bankDetails, ...rest } = createPaymentMethodDto;
      const newPaymentMethod = this.paymentMethodRepository.create({
        ...rest,
        tenant: { id: tenantId } as any,
        bankDetails: bankDetails ? ({ ...bankDetails } as any) : null,
      });
      const savedPaymentMethod =
        await this.paymentMethodRepository.save(newPaymentMethod);

      return new StandardResponse<PaymentMethod[]>(
        true,
        '¡El método de pago ha sido creado con éxito! 🎉',
        [savedPaymentMethod],
        201,
      );
    } catch {
      throw new InternalServerErrorException(
        '¡Ha ocurrido un error al crear el método de pago! 😱',
      );
    }
  }
}
