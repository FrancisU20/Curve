import { IsNotEmpty, IsUUID, IsInt, Min } from 'class-validator';

export class PlanTypeAllocationInputDto {
  @IsNotEmpty()
  @IsUUID()
  exerciseTypeId: string;

  @IsNotEmpty()
  @IsInt({ message: 'El número de clases debe ser un entero válido.' })
  @Min(1, { message: 'El número de clases debe ser al menos 1.' })
  classesCount: number;
}
