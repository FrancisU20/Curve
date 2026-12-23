import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AppLogger } from 'src/common/logging/app-logger';

@Injectable()
export class ClientRoleService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // El registro público nunca deja elegir rol — el catálogo `roles` fija
  // 'client' como el único posible acá. Sin esta fila en user_tenant_roles
  // (fuente real de autorización, ver TenantContextService) el login deja
  // roles=[] y el guard de rutas del cliente manda a /unauthorized aunque
  // Cognito haya autenticado bien — bug real detectado 2026-09-14: el alta
  // nunca escribía esta tabla tras la migración a roles por tenant.
  async assign(userId: string, tenantId?: string): Promise<void> {
    if (!tenantId) return;
    try {
      const existing = await this.dataSource.query(
        `SELECT 1 FROM user_tenant_roles
         WHERE user_id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [userId, tenantId],
      );
      if (existing.length) return;

      const roleId = await this.findClientRoleId();
      if (!roleId) {
        AppLogger.error(
          'No se encontró el rol "client" en el catálogo de roles',
          undefined,
          { userId, tenantId },
        );
        return;
      }

      await this.dataSource.query(
        `INSERT INTO user_tenant_roles (user_id, tenant_id, role_id) VALUES ($1, $2, $3)`,
        [userId, tenantId, roleId],
      );
    } catch (error) {
      // No se aborta el registro por esto — Cognito y el usuario en BD ya
      // quedaron creados; un admin puede asignar el rol manualmente
      // (admin/clientes) como respaldo si esto llegara a fallar.
      AppLogger.error('Error asignando rol "client" al registrar', error, {
        userId,
        tenantId,
      });
    }
  }

  async hasStaffRole(userId: string): Promise<boolean> {
    const staffRoles: { id: string }[] = await this.dataSource.query(
      `SELECT utr.id FROM user_tenant_roles utr
       JOIN roles r ON r.id = utr.role_id
       WHERE utr.user_id = $1 AND utr.deleted_at IS NULL AND r.code <> 'client'
       LIMIT 1`,
      [userId],
    );
    return staffRoles.length > 0;
  }

  private async findClientRoleId(): Promise<string | undefined> {
    const [role]: { id: string }[] = await this.dataSource.query(
      `SELECT id FROM roles WHERE code = 'client' AND deleted_at IS NULL LIMIT 1`,
    );
    return role?.id;
  }
}
