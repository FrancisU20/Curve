import { IsNotEmpty, IsUUID, IsDateString, IsInt, Min } from 'class-validator';

export class CreateClassDto {
  @IsNotEmpty()
  @IsUUID('4', { message: 'schedule must be a valid UUID' })
  schedule: string; // ID del horario (Schedule)

  @IsNotEmpty()
  @IsInt({ message: 'availableClasses must be an integer' })
  @Min(1, { message: 'availableClasses must be at least 1' })
  availableClasses: number; // Número de clases disponibles

  @IsNotEmpty()
  @IsDateString(
    {},
    { message: 'classDate must be a valid date in the format YYYY-MM-DD' },
  )
  classDate: string; // Fecha de la clase en formato ISO (YYYY-MM-DD)
}
