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
    const rows: AttendanceUpdate[] = await this.dataSource.query(
      `
        UPDATE users_classes uc
        SET attendance_status = $2::varchar,
            attendance_marked_at = CASE
              WHEN $2::varchar = 'UNKNOWN' THEN NULL ELSE now()
            END,
            attendance_marked_by = CASE
              WHEN $2::varchar = 'UNKNOWN' THEN NULL ELSE $3::uuid
            END,
            updated_at = now()
        FROM classes c
        JOIN schedules s ON s.id = c.schedule_id
        JOIN branches b ON b.id = s.branch_id
        WHERE uc.class_id = c.id
          AND uc.id = $1::uuid
          AND b.tenant_id = $4::uuid
        RETURNING uc.id,
                  uc.attendance_status AS "attendanceStatus",
                  uc.attendance_marked_at AS "attendanceMarkedAt"
      `,
      [reservationId, status, actorUserId, tenantId],
    );
    if (!rows.length) {
      throw new NotFoundException('La reserva indicada no existe.');
    }

    return new StandardResponse(true, 'Asistencia actualizada.', rows[0], 200);
  }
}
