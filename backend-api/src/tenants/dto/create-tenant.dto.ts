import {
  IsNotEmpty,
  IsString,
  IsOptional,
  Matches,
  Length,
} from 'class-validator';

export class CreateTenantDto {
  @IsNotEmpty()
  @IsString()
  code: string;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsOptional()
  @Matches(/^#[0-9a-fA-F]{6}$/, {
    message: 'color debe ser un hex de 6 dígitos, ej. #A0917D',
  })
  color?: string;

  @IsNotEmpty()
  @IsString()
  @Length(2, 2)
  countryCode: string;

  @IsNotEmpty()
  @IsString()
  timezone: string;
}
