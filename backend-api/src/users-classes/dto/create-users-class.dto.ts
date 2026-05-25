import { IsUUID, IsEnum, IsOptional, IsString } from 'class-validator';
import { UserClassStatus } from 'src/common/constants/status.enum';

export class CreateUsersClassDto {
  @IsUUID()
  @IsString()
  userId: string; // ID del usuario

  @IsUUID()
  @IsString()
  classId: string; // ID de la clase

  @IsOptional()
  @IsEnum(UserClassStatus)
  status?: UserClassStatus;
}
