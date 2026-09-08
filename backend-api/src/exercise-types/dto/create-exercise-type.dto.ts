import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';

export class CreateExerciseTypeDto {
  @IsNotEmpty()
  @IsUUID()
  tenantId: string;

  @IsNotEmpty()
  @IsString()
  code: string;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsOptional()
  @Matches(/^#[0-9a-fA-F]{6}$/, {
    message: 'color debe ser un hex de 6 dígitos, ej. #475DA5',
  })
  color?: string;
}
