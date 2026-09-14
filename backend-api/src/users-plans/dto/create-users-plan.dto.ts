import { IsDate, IsOptional, IsString, IsUUID, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import {
  UserPlanStatus,
  UserPlanOrigin,
} from 'src/common/constants/status.enum';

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

  // Obligatoria solo si origin=PAID (validado en el caso de uso).
  @IsOptional()
  @IsString()
  paymentPhoto?: string;

  @IsOptional()
  @IsEnum(UserPlanStatus)
  status?: UserPlanStatus;

  // Por defecto PAID. COMPLIMENTARY es una suscripción regalada (no cuenta
  // en estadísticas de ingreso) y exige grantedByUserId.
  @IsOptional()
  @IsEnum(UserPlanOrigin)
  origin?: UserPlanOrigin;

  @IsOptional()
  @IsUUID()
  grantedByUserId?: string;
}
