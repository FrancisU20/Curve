import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AttendanceService } from './attendance.service';
import { AttendanceStatus } from './dto/statistics-query.dto';

const TENANT_ID = 'tenant-curve';

describe('AttendanceService', () => {
  it('records the already authorized database user, scoped to the tenant of the request', async () => {
    const query = jest.fn().mockResolvedValue([
      {
        id: '9f8ddaf8-7e7b-4586-b956-dcb39fc912b7',
        attendanceStatus: AttendanceStatus.ATTENDED,
        attendanceMarkedAt: new Date('2026-09-02T12:00:00Z'),
      },
    ]);
    const service = new AttendanceService({
      query,
    } as unknown as DataSource);

    const response = await service.markAttendance(
      '9f8ddaf8-7e7b-4586-b956-dcb39fc912b7',
      AttendanceStatus.ATTENDED,
      'cd73fd86-335f-40c4-bf5c-ec23d8d5f4c7',
      TENANT_ID,
    );

    expect(response.success).toBe(true);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][1]).toEqual([
      '9f8ddaf8-7e7b-4586-b956-dcb39fc912b7',
      AttendanceStatus.ATTENDED,
      'cd73fd86-335f-40c4-bf5c-ec23d8d5f4c7',
      TENANT_ID,
    ]);
    const sql = query.mock.calls[0][0] as string;
    expect(sql).toContain('JOIN branches b ON b.id = s.branch_id');
    expect(sql).toContain('b.tenant_id = $4::uuid');
  });

  it('reports a missing reservation, including one that belongs to another tenant', async () => {
    const service = new AttendanceService({
      query: jest.fn().mockResolvedValue([]),
    } as unknown as DataSource);

    await expect(
      service.markAttendance(
        '9f8ddaf8-7e7b-4586-b956-dcb39fc912b7',
        AttendanceStatus.NO_SHOW,
        'cd73fd86-335f-40c4-bf5c-ec23d8d5f4c7',
        TENANT_ID,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
