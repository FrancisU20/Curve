import {
  IsDate,
  IsOptional,
  IsString,
  IsUUID,
  IsEnum,
  IsInt,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { UserPlanStatus } from 'src/common/constants/status.enum';

export class CreateUsersPlanDto {
  @IsUUID()
  @IsString()
  userId: string; // ID del usuario

  @IsUUID()
  @IsString()
  planId: string; // ID del plan

  @IsDate()
  @Type(() => Date) // Transformar automáticamente la fecha de strings
  planStart: Date; // Fecha de inicio del plan

  @IsDate()
  @Type(() => Date) // Transformar automáticamente la fecha de strings
  planEnd: Date; // Fecha de fin del plan

  @IsOptional()
  @IsInt()
  @Min(0)
  scheduledClasses?: number; // Número de clases asistidas (opcional)

  @IsString()
  paymentPhoto: string; // Foto del comprobante de pago

  @IsOptional()
  @IsEnum(UserPlanStatus)
  status?: UserPlanStatus;
}
