import { IsString, IsUUID } from 'class-validator';

export class CreateUsersNutritionalSheetDto {
  @IsUUID()
  @IsString()
  userId: string; // ID del usuario

  @IsUUID()
  @IsString()
  tenantId: string; // Tenant al que pertenece esta ficha

  @IsString()
  userNutritionalData: string; // ID del plan
}
