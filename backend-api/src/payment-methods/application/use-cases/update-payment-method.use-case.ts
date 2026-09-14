import { Inject, Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdatePaymentMethodDto } from '../../dto/update-payment-method.dto';
import { PaymentMethod } from '../../entities/payment-method.entity';
import {
  PAYMENT_METHOD_REPOSITORY,
  PaymentMethodRepositoryPort,
} from '../../domain/ports/payment-method.repository.port';

@Injectable()
export class UpdatePaymentMethodUseCase {
  constructor(
    @Inject(PAYMENT_METHOD_REPOSITORY)
    private readonly paymentMethodRepository: PaymentMethodRepositoryPort,
  ) {}

  async execute(
    id: string,
    updatePaymentMethodDto: UpdatePaymentMethodDto,
  ): Promise<StandardResponse<PaymentMethod>> {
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

      const { tenantId, bankDetails, ...rest } = updatePaymentMethodDto;
      const changes: Partial<PaymentMethod> = { ...rest };
      if (tenantId) changes.tenant = { id: tenantId } as any;
      // Merge sobre la fila existente (con su id) para que el cascade de
      // TypeORM haga UPDATE en vez de intentar un INSERT que choque contra
      // el UNIQUE de payment_method_id.
      if (bankDetails) {
        changes.bankDetails = {
          ...(paymentMethod.bankDetails ?? {}),
          ...bankDetails,
        } as any;
      }

      const updatedPaymentMethod = await this.paymentMethodRepository.update(
        paymentMethod,
        changes,
      );

      return new StandardResponse<PaymentMethod>(
        true,
        '¡Método de pago actualizado con éxito! 🎉',
        updatedPaymentMethod,
        200,
      );
    } catch (error) {
      return new StandardResponse<PaymentMethod>(
        false,
        '¡Ha ocurrido un error al actualizar el método de pago! 😱',
        null,
        500,
        error,
      );
    }
  }
}
