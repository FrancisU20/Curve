import { IsOptional, IsString, IsUUID, Matches } from 'class-validator';

export class CreateFileAssetDto {
  @IsUUID()
  tenantId: string; // Tenant dueño del archivo — define el prefijo en S3

  @IsString()
  path: string; // Ruta del archivo como URL

  @IsOptional()
  @IsString()
  @Matches(/^[^/]*$/)
  fileName?: string; // Nombre del archivo
}
