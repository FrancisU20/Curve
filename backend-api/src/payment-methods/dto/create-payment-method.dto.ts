import { IsNotEmpty, IsString, IsIn, IsEnum } from 'class-validator';
import { PaymentMethodStatus } from 'src/common/constants/status.enum';

export class CreatePaymentMethodDto {
  @IsNotEmpty()
  @IsString()
  @IsIn(['Transferencia', 'Tarjeta de Crédito', 'Efectivo'], {
    message:
      'El tipo de pago debe ser: Transferencia, Tarjeta de Crédito o Efectivo.',
  })
  paymentType: 'Transferencia' | 'Tarjeta de Crédito' | 'Efectivo'; // Tipo de pago

  @IsNotEmpty()
  @IsEnum(PaymentMethodStatus, {
    message: 'El estado debe ser: A o I.',
  })
  status: PaymentMethodStatus;
}
