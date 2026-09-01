import { DataSource } from 'typeorm';
import { AdminStatisticsService } from './admin-statistics.service';
import { StatisticsGranularity } from './dto/statistics-query.dto';

describe('AdminStatisticsService business definitions', () => {
  it('separates estimated, confirmed and pending sales on users_plans.created_at', async () => {
    const query = jest.fn().mockResolvedValueOnce([
      {
        estimatedSales: 2,
        confirmedSales: 1,
        pendingSales: 1,
        estimatedRevenue: '144.00',
        confirmedRevenue: '72.00',
        pendingRevenue: '72.00',
        averageTicket: '72.00',
        confirmedAverageTicket: '72.00',
        averagePendingHours: '4.5',
      },
    ]);
    const service = new AdminStatisticsService({
      query,
    } as unknown as DataSource);

    const response = await service.salesSummary({
      granularity: StatisticsGranularity.MONTH,
      from: '2026-09-01',
      to: '2026-09-30',
      compare: 'false',
    });

    expect(response.data.totalSales).toBe(2);
    expect(response.data.totalRevenue).toBe(144);
    expect(response.data.estimatedSales).toBe(2);
    expect(response.data.confirmedSales).toBe(1);
    expect(response.data.pendingSales).toBe(1);
    expect(response.data.estimatedRevenue).toBe(144);
    expect(response.data.confirmedRevenue).toBe(72);
    expect(response.data.pendingRevenue).toBe(72);
    expect(response.data.confirmationRate).toBe(50);
    expect(response.data.averageTicket).toBe(72);

    const salesSql = query.mock.calls[0][0] as string;
    expect(salesSql).toContain('FROM users_plans up');
    expect(salesSql).toContain('JOIN plans p ON p.id = up.plan_id');
    expect(salesSql).toContain('up.created_at');
    expect(salesSql).toContain("up.status IN ('A', 'C')");
    expect(salesSql).toContain("up.status = 'I'");
    expect(salesSql).not.toContain('membership_sales');
  });

  it('defines a new client by the first users_plans creation date', async () => {
    const query = jest.fn().mockResolvedValueOnce([
      {
        totalUsers: 10,
        totalClients: 6,
        newClients: 1,
        buyingClients: 2,
        clientsWithNutrition: 3,
        clientsWithPhoto: 5,
      },
    ]);
    const service = new AdminStatisticsService({
      query,
    } as unknown as DataSource);

    const response = await service.clientsSummary({
      granularity: StatisticsGranularity.MONTH,
      from: '2026-09-01',
      to: '2026-09-30',
      compare: 'false',
    });

    expect(response.data.newClients).toBe(1);
    expect(response.data.totalClients).toBe(6);

    const clientsSql = query.mock.calls[0][0] as string;
    expect(clientsSql).toContain('MIN(created_at) AS first_purchase');
    expect(clientsSql).toContain('FROM users_plans');
    expect(clientsSql).not.toContain("role = 'client'");
  });

  it('groups occupancy by weekday, saturday and holiday schedule categories', async () => {
    const query = jest.fn().mockResolvedValueOnce([
      {
        scheduleId: 'weekday',
        dayCategory: 'W',
        startHour: '08:00',
        endHour: '09:00',
        classes: 5,
        booked: 8,
        capacity: 10,
        occupancy: '80.00',
      },
      {
        scheduleId: 'saturday',
        dayCategory: 'S',
        startHour: '09:00',
        endHour: '10:00',
        classes: 2,
        booked: 4,
        capacity: 6,
        occupancy: '66.67',
      },
      {
        scheduleId: 'holiday',
        dayCategory: 'H',
        startHour: '10:00',
        endHour: '11:00',
        classes: 1,
        booked: 1,
        capacity: 3,
        occupancy: '33.33',
      },
    ]);
    const service = new AdminStatisticsService({
      query,
    } as unknown as DataSource);

    const response = await service.classesOccupancy({
      granularity: StatisticsGranularity.MONTH,
      from: '2026-09-01',
      to: '2026-09-30',
      compare: 'false',
    });

    expect(response.data.weekdaySchedules).toHaveLength(1);
    expect(response.data.saturdaySchedules).toHaveLength(1);
    expect(response.data.holidaySchedules).toHaveLength(1);
    expect(response.data.saturdaySchedules[0].occupancy).toBe(66.67);
  });
});
