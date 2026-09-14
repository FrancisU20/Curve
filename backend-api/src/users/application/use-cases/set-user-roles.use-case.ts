import {
  BadRequestException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';

interface RoleRow {
  id: string;
  code: string;
}

/**
 * Reemplaza el conjunto de roles de un usuario en un tenant (no agrega uno
 * solo: fija exactamente cuáles quedan activos). Un usuario puede tener
 * varios roles simultáneos en el mismo tenant (ej. client + promoter) — ver
 * user_tenant_roles. Los códigos vienen del catálogo `roles`, no de un enum,
 * así que un código inexistente es un error de negocio, no una excepción
 * inesperada.
 */
@Injectable()
export class SetUserRolesUseCase {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(
    userId: string,
    tenantId: string,
    roleCodes: string[],
  ): Promise<StandardResponse<{ roles: string[] }>> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const user = await queryRunner.manager.query(
        `SELECT id FROM users WHERE id = $1 AND deleted_at IS NULL`,
        [userId],
      );
      if (!user.length) {
        throw new NotFoundException('Usuario no encontrado.');
      }

      const uniqueCodes = [...new Set(roleCodes)];
      let targetRoles: RoleRow[] = [];
      if (uniqueCodes.length) {
        targetRoles = await queryRunner.manager.query(
          `SELECT id, code FROM roles WHERE code = ANY($1) AND deleted_at IS NULL`,
          [uniqueCodes],
        );
        const foundCodes = new Set(targetRoles.map((r) => r.code));
        const missing = uniqueCodes.filter((c) => !foundCodes.has(c));
        if (missing.length) {
          throw new BadRequestException(
            `Rol(es) inexistente(s): ${missing.join(', ')}.`,
          );
        }
      }

      const currentActive: { role_id: string }[] =
        await queryRunner.manager.query(
          `SELECT role_id FROM user_tenant_roles
         WHERE user_id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [userId, tenantId],
        );
      const currentRoleIds = new Set(currentActive.map((r) => r.role_id));
      const targetRoleIds = new Set(targetRoles.map((r) => r.id));

      const toRemove = [...currentRoleIds].filter(
        (id) => !targetRoleIds.has(id),
      );
      const toAdd = [...targetRoleIds].filter((id) => !currentRoleIds.has(id));

      if (toRemove.length) {
        await queryRunner.manager.query(
          `UPDATE user_tenant_roles
           SET deleted_at = now()
           WHERE user_id = $1 AND tenant_id = $2 AND role_id = ANY($3) AND deleted_at IS NULL`,
          [userId, tenantId, toRemove],
        );
      }

      for (const roleId of toAdd) {
        // Reactiva una fila desactivada si existe (el índice único es
        // condicional a deleted_at IS NULL) en vez de insertar una nueva.
        // Se decide con un SELECT previo, no con el resultado del UPDATE:
        // queryRunner.query()/manager.query() para UPDATE...RETURNING no
        // tiene un shape confiable en todos los entornos (verificado contra
        // dev: local devuelve [rows, affected], el Lambda desplegado no
        // siempre) — confiar en `.length` ahí dejaba este INSERT sin
        // ejecutarse nunca cuando de verdad hacía falta uno nuevo.
        const deactivated: { id: string }[] = await queryRunner.manager.query(
          `SELECT id FROM user_tenant_roles
           WHERE user_id = $1 AND tenant_id = $2 AND role_id = $3 AND deleted_at IS NOT NULL`,
          [userId, tenantId, roleId],
        );
        if (deactivated.length) {
          await queryRunner.manager.query(
            `UPDATE user_tenant_roles SET deleted_at = NULL WHERE id = $1`,
            [deactivated[0].id],
          );
        } else {
          await queryRunner.manager.query(
            `INSERT INTO user_tenant_roles (user_id, tenant_id, role_id)
             VALUES ($1, $2, $3)`,
            [userId, tenantId, roleId],
          );
        }
      }

      await queryRunner.commitTransaction();

      return new StandardResponse(
        true,
        'Roles actualizados con éxito.',
        { roles: targetRoles.map((r) => r.code) },
        HttpStatus.OK,
      );
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
