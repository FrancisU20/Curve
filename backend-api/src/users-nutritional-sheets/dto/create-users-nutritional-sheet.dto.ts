import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class CreateUsersNutritionalSheetDto {
  @IsUUID()
  @IsString()
  userId: string; // ID del usuario

  @IsUUID()
  @IsString()
  tenantId: string; // Tenant al que pertenece esta ficha

  // Acepta string (JSON serializado, como manda el frontend hoy) u objeto —
  // ver parse-nutritional-data.helper.ts.
  @IsNotEmpty()
  userNutritionalData: string | Record<string, unknown>;
}
