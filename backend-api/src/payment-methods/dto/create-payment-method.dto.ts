import {
  IsNotEmpty,
  IsString,
  IsEnum,
  IsOptional,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  PaymentMethodStatus,
  PaymentMethodType,
} from 'src/common/constants/status.enum';

export class BankDetailsDto {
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
}

export class CreatePaymentMethodDto {
  @IsNotEmpty()
  @IsUUID()
  tenantId: string;

  @IsNotEmpty()
  @IsEnum(PaymentMethodType, {
    message: 'El tipo de pago debe ser: TRANSFER, CARD o CASH.',
  })
  typeCode: PaymentMethodType;

  @IsOptional()
  @ValidateNested()
  @Type(() => BankDetailsDto)
  bankDetails?: BankDetailsDto;

  @IsNotEmpty()
  @IsEnum(PaymentMethodStatus, {
    message: 'El estado debe ser: A o I.',
  })
  status: PaymentMethodStatus;
}
