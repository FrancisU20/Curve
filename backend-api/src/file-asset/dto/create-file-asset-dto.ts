import { IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateFileAssetDto {
  @IsUUID()
  tenantId: string; // Tenant dueño del archivo — define el prefijo en S3

  @IsString()
  path: string; // Ruta del archivo como URL

  @IsOptional()
  @IsString()
  fileName?: string; // Nombre del archivo
}
