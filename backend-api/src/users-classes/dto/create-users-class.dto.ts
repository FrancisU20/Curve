import { IsUUID, IsEnum, IsOptional, IsString } from 'class-validator';

export class CreateUsersClassDto {
  @IsUUID()
  @IsString()
  userId: string; // ID del usuario

  @IsUUID()
  @IsString()
  classId: string; // ID de la clase

  @IsOptional()
  @IsEnum(['A', 'C', 'X'])
  status?: 'A' | 'C' | 'X';
}
