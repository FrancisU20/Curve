import { IsNotEmpty, IsString, IsIn, IsUUID, Matches } from 'class-validator';

export class CreateScheduleDto {
  @IsNotEmpty()
  @IsUUID()
  branchId: string;

  @IsNotEmpty()
  @IsUUID()
  exerciseTypeId: string;

  @IsNotEmpty()
  @IsString()
  @IsIn(['H', 'W', 'S'], {
    message: 'dayCategory must be one of the following values: H, W, S',
  }) // Validar que solo sea 'H', 'W' o 'S'
  dayCategory: 'H' | 'W' | 'S';

  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'startHour must be in the format HH:mm (24-hour format)',
  }) // Validar el formato de hora HH:mm
  startHour: string;

  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'endHour must be in the format HH:mm (24-hour format)',
  }) // Validar el formato de hora HH:mm
  endHour: string;
}
