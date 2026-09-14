import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';

@Injectable()
export class FindPublicMemberUseCase {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(id: string, tenantId: string): Promise<StandardResponse<any>> {
    // Filtrado por tenant obligatorio: sin él, una clienta con plan activo en
    // más de una empresa devolvería filas ambiguas (una por tenant) y
    // rows[0] elegiría una arbitrariamente. El QR de un carnet es siempre de
    // UNA empresa — es esa empresa la que pregunta "¿está activa aquí?".
    const rows = await this.dataSource.query(
      `SELECT
         u.name, u.lastname, u.photo,
         p.name AS plan_name
       FROM users u
       LEFT JOIN users_plans up
         ON up.user_id = u.id AND up.status = 'A' AND up.deleted_at IS NULL
         AND up.tenant_id = $2
       LEFT JOIN plans p ON p.id = up.plan_id
       WHERE u.id = $1 AND u.status = 'A' AND u.deleted_at IS NULL`,
      [id, tenantId],
    );

    if (!rows.length) throw new NotFoundException('Miembro no encontrado.');

    const row = rows[0];
    return new StandardResponse(
      true,
      'Miembro verificado.',
      {
        name: row.name,
        lastname: row.lastname,
        photo: row.photo ?? null,
        activePlan: row.plan_name ? { name: row.plan_name } : null,
      },
      HttpStatus.OK,
    );
  }
}
