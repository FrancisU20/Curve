export class CreateFileAssetDto {
  tenantId: string; // Tenant dueño del archivo — define el prefijo en S3
  path: string; // Ruta del archivo como URL
  fileName?: string; // Nombre del archivo
}
