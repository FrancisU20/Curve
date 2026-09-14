import { IsNotEmpty, IsOptional, IsUUID, IsInt, Min } from 'class-validator';

export class PlanTypeAllocationInputDto {
  // Ausente/null = "cualquier tipo" (plan maestro, pool compartido).
  @IsOptional()
  @IsUUID()
  exerciseTypeId?: string;

  @IsNotEmpty()
  @IsInt({ message: 'El número de clases debe ser un entero válido.' })
  @Min(1, { message: 'El número de clases debe ser al menos 1.' })
  classesCount: number;
}
