import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsNumber,
  IsUUID,
  IsArray,
  ArrayMinSize,
  ValidateNested,
  Min,
  MaxLength,
  IsInt,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PlanTypeAllocationInputDto } from './plan-type-allocation-input.dto';

export class CreatePlanDto {
  @IsNotEmpty()
  @IsUUID()
  tenantId: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(255, {
    message: 'El nombre no puede tener más de 255 caracteres.',
  })
  name: string; // Nombre del plan

  @IsOptional()
  @IsString()
  description?: string; // Descripción del plan

  @IsNotEmpty()
  @IsNumber({}, { message: 'El precio base debe ser un número válido.' })
  @Min(0, { message: 'El precio base no puede ser negativo.' })
  basePrice: number; // Precio base del plan

  @IsOptional()
  @IsNumber({}, { message: 'El precio por clase debe ser un número válido.' })
  @Min(0, { message: 'El precio por clase no puede ser negativo.' })
  pricePerClass?: number; // Precio por clase

  @IsOptional()
  @IsInt({ message: 'El período de validez debe ser un entero válido.' })
  @Min(0, { message: 'El período de validez no puede ser negativo.' })
  classesValidityPeriod?: number; // Periodo de validez en días

  // Cupos por tipo de ejercicio. Una fila = plan de un solo tipo; dos o más
  // = plan mix. Al menos un tipo es obligatorio.
  @IsNotEmpty()
  @IsArray()
  @ArrayMinSize(1, {
    message: 'El plan debe incluir al menos un tipo de ejercicio.',
  })
  @ValidateNested({ each: true })
  @Type(() => PlanTypeAllocationInputDto)
  typeAllocations: PlanTypeAllocationInputDto[];
}
