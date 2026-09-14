import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AttendanceService } from './attendance.service';
import { AttendanceStatus } from './dto/statistics-query.dto';

const TENANT_ID = 'tenant-curve';
const RESERVATION_ID = '9f8ddaf8-7e7b-4586-b956-dcb39fc912b7';
const ACTOR_ID = 'cd73fd86-335f-40c4-bf5c-ec23d8d5f4c7';

describe('AttendanceService', () => {
  it('validates the reservation belongs to the tenant before writing anything', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ id: RESERVATION_ID }]) // tenant-scoped lookup
      .mockResolvedValueOnce([
        {
          id: RESERVATION_ID,
          attendanceStatus: AttendanceStatus.ATTENDED,
          attendanceMarkedAt: new Date('2026-09-02T12:00:00Z'),
        },
      ]);
    const service = new AttendanceService({ query } as unknown as DataSource);

    const response = await service.markAttendance(
      RESERVATION_ID,
      AttendanceStatus.ATTENDED,
      ACTOR_ID,
      TENANT_ID,
    );

    expect(response.success).toBe(true);
    expect(query).toHaveBeenCalledTimes(2);

    const lookupSql = query.mock.calls[0][0] as string;
    expect(lookupSql).toContain('JOIN branches b ON b.id = s.branch_id');
    expect(lookupSql).toContain('b.tenant_id = $2::uuid');
    expect(query.mock.calls[0][1]).toEqual([RESERVATION_ID, TENANT_ID]);

    const upsertSql = query.mock.calls[1][0] as string;
    expect(upsertSql).toContain('INSERT INTO class_attendances');
    expect(upsertSql).toContain('ON CONFLICT (users_class_id) DO UPDATE');
    expect(query.mock.calls[1][1]).toEqual([
      RESERVATION_ID,
      AttendanceStatus.ATTENDED,
      ACTOR_ID,
    ]);
  });

  it('deletes the attendance row instead of writing UNKNOWN explicitly', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ id: RESERVATION_ID }])
      .mockResolvedValueOnce([]);
    const service = new AttendanceService({ query } as unknown as DataSource);

    const response = await service.markAttendance(
      RESERVATION_ID,
      AttendanceStatus.UNKNOWN,
      ACTOR_ID,
      TENANT_ID,
    );

    expect(response.data).toEqual({
      id: RESERVATION_ID,
      attendanceStatus: AttendanceStatus.UNKNOWN,
      attendanceMarkedAt: null,
    });
    expect(query).toHaveBeenCalledTimes(2);
    const deleteSql = query.mock.calls[1][0] as string;
    expect(deleteSql).toContain('DELETE FROM class_attendances');
  });

  it('reports a missing reservation, including one that belongs to another tenant', async () => {
    const service = new AttendanceService({
      query: jest.fn().mockResolvedValue([]),
    } as unknown as DataSource);

    await expect(
      service.markAttendance(
        RESERVATION_ID,
        AttendanceStatus.NO_SHOW,
        ACTOR_ID,
        TENANT_ID,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
