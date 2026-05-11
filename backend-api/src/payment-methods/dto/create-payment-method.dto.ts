import { IsNotEmpty, IsString, IsIn } from 'class-validator';

export class CreatePaymentMethodDto {
  @IsNotEmpty()
  @IsString()
  @IsIn(['Transferencia', 'Tarjeta de Crédito', 'Efectivo'], {
    message:
      'El tipo de pago debe ser: Transferencia, Tarjeta de Crédito o Efectivo.',
  })
  paymentType: 'Transferencia' | 'Tarjeta de Crédito' | 'Efectivo'; // Tipo de pago

  @IsNotEmpty()
  @IsString()
  @IsIn(['A', 'I'], {
    message: 'El estado debe ser: A o I.',
  })
  status: 'A' | 'I'; // Estado del método de pago
}
