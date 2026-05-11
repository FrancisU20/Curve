import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsNumber,
  Min,
  MaxLength,
  IsInt,
} from 'class-validator';

export class CreatePlanDto {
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
  @IsInt({ message: 'El número de clases debe ser un entero válido.' })
  @Min(0, { message: 'El número de clases no puede ser negativo.' })
  classesCount?: number; // Número de clases incluidas

  @IsOptional()
  @IsInt({ message: 'El período de validez debe ser un entero válido.' })
  @Min(0, { message: 'El período de validez no puede ser negativo.' })
  classesValidityPeriod?: number; // Periodo de validez en días
}
