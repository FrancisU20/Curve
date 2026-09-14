import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { AttendanceStatus } from './dto/statistics-query.dto';

export interface AttendanceUpdate {
  id: string;
  attendanceStatus: AttendanceStatus;
  attendanceMarkedAt: Date | null;
}

@Injectable()
export class AttendanceService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async markAttendance(
    reservationId: string,
    status: AttendanceStatus,
    actorUserId: string,
    tenantId: string,
  ): Promise<StandardResponse<AttendanceUpdate>> {
    // La reserva se resuelve vía class → schedule → branch → tenant y se
    // exige que coincida con el tenant de la request: sin esto, un admin de
    // un tenant podría marcar asistencia en una reserva de otro tenant con
    // solo conocer su UUID.
    const target: { id: string }[] = await this.dataSource.query(
      `
        SELECT uc.id
        FROM users_classes uc
        JOIN classes c ON c.id = uc.class_id
        JOIN schedules s ON s.id = c.schedule_id
        JOIN branches b ON b.id = s.branch_id
        WHERE uc.id = $1::uuid AND b.tenant_id = $2::uuid
      `,
      [reservationId, tenantId],
    );
    if (!target.length) {
      throw new NotFoundException('La reserva indicada no existe.');
    }

    // Sin fila en class_attendances = UNKNOWN (no se guarda un valor
    // explícito para "sin marcar" — ver class-attendance.entity.ts).
    if (status === AttendanceStatus.UNKNOWN) {
      await this.dataSource.query(
        `DELETE FROM class_attendances WHERE users_class_id = $1::uuid`,
        [reservationId],
      );
      return new StandardResponse(
        true,
        'Asistencia actualizada.',
        {
          id: reservationId,
          attendanceStatus: AttendanceStatus.UNKNOWN,
          attendanceMarkedAt: null,
        },
        200,
      );
    }

    const rows: AttendanceUpdate[] = await this.dataSource.query(
      `
        INSERT INTO class_attendances (users_class_id, status, marked_at, marked_by)
        VALUES ($1::uuid, $2::varchar, now(), $3::uuid)
        ON CONFLICT (users_class_id) DO UPDATE
          SET status = $2::varchar, marked_at = now(), marked_by = $3::uuid
        RETURNING users_class_id AS id,
                  status AS "attendanceStatus",
                  marked_at AS "attendanceMarkedAt"
      `,
      [reservationId, status, actorUserId],
    );

    return new StandardResponse(true, 'Asistencia actualizada.', rows[0], 200);
  }
}
