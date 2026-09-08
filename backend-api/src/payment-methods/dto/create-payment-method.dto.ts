import {
  IsNotEmpty,
  IsString,
  IsIn,
  IsEnum,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { PaymentMethodStatus } from 'src/common/constants/status.enum';

export class CreatePaymentMethodDto {
  @IsNotEmpty()
  @IsUUID()
  tenantId: string;

  @IsNotEmpty()
  @IsString()
  @IsIn(['Transferencia', 'Tarjeta de Crédito', 'Efectivo'], {
    message:
      'El tipo de pago debe ser: Transferencia, Tarjeta de Crédito o Efectivo.',
  })
  paymentType: 'Transferencia' | 'Tarjeta de Crédito' | 'Efectivo'; // Tipo de pago

  @IsOptional()
  @IsString()
  bankName?: string;

  @IsOptional()
  @IsString()
  accountNumber?: string;

  @IsOptional()
  @IsString()
  accountHolder?: string;

  @IsOptional()
  @IsString()
  taxId?: string;

  @IsOptional()
  @IsString()
  instructions?: string;

  @IsNotEmpty()
  @IsEnum(PaymentMethodStatus, {
    message: 'El estado debe ser: A o I.',
  })
  status: PaymentMethodStatus;
}
