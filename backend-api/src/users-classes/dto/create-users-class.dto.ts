import { IsUUID, IsEnum, IsOptional, IsString } from 'class-validator';

export class CreateUsersClassDto {
  @IsUUID()
  @IsString()
  userId: string; // ID del usuario

  @IsUUID()
  @IsString()
  classId: string; // ID de la clase

  @IsOptional()
  @IsEnum(['A', 'E', 'C', 'X'])
  status?: 'A' | 'E' | 'C' | 'X'; // Estado de la clase (opcional, predeterminado según la lógica del servicio)
}
