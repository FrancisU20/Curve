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
  ): Promise<StandardResponse<AttendanceUpdate>> {
    const rows: AttendanceUpdate[] = await this.dataSource.query(
      `
        UPDATE users_classes
        SET attendance_status = $2::varchar,
            attendance_marked_at = CASE
              WHEN $2::varchar = 'UNKNOWN' THEN NULL ELSE now()
            END,
            attendance_marked_by = CASE
              WHEN $2::varchar = 'UNKNOWN' THEN NULL ELSE $3::uuid
            END,
            updated_at = now()
        WHERE id = $1::uuid
        RETURNING id,
                  attendance_status AS "attendanceStatus",
                  attendance_marked_at AS "attendanceMarkedAt"
      `,
      [reservationId, status, actorUserId],
    );
    if (!rows.length) {
      throw new NotFoundException('La reserva indicada no existe.');
    }

    return new StandardResponse(true, 'Asistencia actualizada.', rows[0], 200);
  }
}
