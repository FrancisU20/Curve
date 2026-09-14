import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

export interface ResolvedTenantContext {
  userId: string;
  roles: string[];
}

interface UserTenantRoleRow {
  userId: string;
  roleCode: string;
}

/**
 * Resuelve, para un email autenticado y un tenant declarado en la request
 * (header X-Tenant-Id), el id del usuario en BD y todos los roles que tiene
 * en ese tenant específico (un usuario puede tener más de uno, ej. client +
 * promoter). Reemplaza la lectura de la columna global users.role.
 */
@Injectable()
export class TenantContextService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async resolve(
    email: string,
    tenantId: string,
  ): Promise<ResolvedTenantContext | null> {
    const rows: UserTenantRoleRow[] = await this.dataSource.query(
      `
        SELECT u.id AS "userId", r.code AS "roleCode"
        FROM users u
        JOIN user_tenant_roles utr
          ON utr.user_id = u.id
         AND utr.tenant_id = $2
         AND utr.deleted_at IS NULL
        JOIN roles r ON r.id = utr.role_id AND r.deleted_at IS NULL
        WHERE lower(u.email) = lower($1)
          AND u.status = 'A'
          AND u.deleted_at IS NULL
      `,
      [email, tenantId],
    );

    if (!rows.length) return null;

    return {
      userId: rows[0].userId,
      roles: rows.map((row) => row.roleCode),
    };
  }
}
