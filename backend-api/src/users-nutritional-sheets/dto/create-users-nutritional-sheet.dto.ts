import { IsString, IsUUID } from 'class-validator';

export class CreateUsersNutritionalSheetDto {
  @IsUUID()
  @IsString()
  userId: string; // ID del usuario

  @IsString()
  userNutritionalData: string; // ID del plan
}
