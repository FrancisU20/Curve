import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';

export class CreateBranchDto {
  @IsNotEmpty()
  @IsUUID()
  tenantId: string;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsOptional()
  @Matches(/^#[0-9a-fA-F]{6}$/, {
    message: 'color debe ser un hex de 6 dígitos, ej. #7167C1',
  })
  color?: string;
}
