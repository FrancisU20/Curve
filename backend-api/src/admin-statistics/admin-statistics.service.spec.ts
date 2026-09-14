import { DataSource } from 'typeorm';
import { AdminStatisticsService } from './admin-statistics.service';
import { StatisticsGranularity } from './dto/statistics-query.dto';
import { ClassStatisticsService } from './services/class-statistics.service';
import { ClientStatisticsService } from './services/client-statistics.service';
import { MembershipStatisticsService } from './services/membership-statistics.service';
import { OperationsStatisticsService } from './services/operations-statistics.service';
import { SalesStatisticsService } from './services/sales-statistics.service';

const TENANT_ID = 'tenant-curve';

describe('AdminStatisticsService business definitions', () => {
  it('composes the overview through domain services without changing its contract', async () => {
    const sales = {
      buildSalesSummary: jest.fn().mockResolvedValue({ totalSales: 2 }),
      buildSalesByPlan: jest.fn().mockResolvedValue([
        { planId: 'pending', confirmedSales: 0 },
        { planId: 'confirmed', confirmedSales: 2 },
      ]),
      buildSalesTimeseries: jest.fn().mockResolvedValue([]),
    } as unknown as SalesStatisticsService;
    const memberships = {
      buildMembershipsSummary: jest.fn().mockResolvedValue({ created: 2 }),
    } as unknown as MembershipStatisticsService;
    const classes = {
      buildClassesSummary: jest.fn().mockResolvedValue({ classes: 1 }),
      buildClassesRanking: jest.fn().mockResolvedValue([]),
    } as unknown as ClassStatisticsService;
    const clients = {
      buildClientsSummary: jest.fn().mockResolvedValue({ totalClients: 1 }),
      buildClientsRanking: jest.fn().mockResolvedValue([]),
    } as unknown as ClientStatisticsService;
    const service = new AdminStatisticsService(
      sales,
      memberships,
      classes,
      clients,
      {} as OperationsStatisticsService,
    );

    const response = await service.overview(
      {
        granularity: StatisticsGranularity.MONTH,
        from: '2026-09-01',
        to: '2026-09-30',
        compare: 'false',
      },
      TENANT_ID,
    );

    expect(response.success).toBe(true);
    expect(response.data.sales).toEqual({ totalSales: 2 });
    expect(response.data.topPlans).toEqual([
      { planId: 'confirmed', confirmedSales: 2 },
    ]);
    expect(sales.buildSalesSummary).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026-09-01', to: '2026-09-30' }),
      TENANT_ID,
    );
    expect(classes.buildClassesRanking).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026-09-01', to: '2026-09-30' }),
      TENANT_ID,
      undefined,
      5,
    );
  });

  it('separates total, confirmed and pending sales on users_plans.created_at, scoped to the tenant and excluding gifted plans', async () => {
    const query = jest.fn().mockResolvedValueOnce([
      {
        totalSales: 2,
        confirmedSales: 1,
        pendingSales: 1,
        totalRevenue: '144.00',
        confirmedRevenue: '72.00',
        pendingRevenue: '72.00',
        averageTicket: '72.00',
        confirmedAverageTicket: '72.00',
        averagePendingHours: '4.5',
      },
    ]);
    const service = new SalesStatisticsService({
      query,
    } as unknown as DataSource);

    const response = await service.salesSummary(
      {
        granularity: StatisticsGranularity.MONTH,
        from: '2026-09-01',
        to: '2026-09-30',
        compare: 'false',
      },
      TENANT_ID,
    );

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
    const salesParams = query.mock.calls[0][1] as unknown[];
    expect(salesSql).toContain('FROM users_plans up');
    expect(salesSql).toContain('JOIN plans p ON p.id = up.plan_id');
    expect(salesSql).toContain('up.created_at');
    expect(salesSql).toContain("up.status IN ('A', 'C')");
    expect(salesSql).toContain("up.status = 'I'");
    expect(salesSql).toContain('up.tenant_id = $3');
    expect(salesSql).toContain('up.deleted_at IS NULL');
    expect(salesSql).toContain("up.origin = 'PAID'");
    expect(salesSql).not.toContain('membership_sales');
    expect(salesParams).toEqual(['2026-09-01', '2026-09-30', TENANT_ID]);
  });

  it('builds a complete daily cumulative series for month views', async () => {
    const query = jest.fn().mockResolvedValueOnce([
      {
        period: '2026-08-01',
        totalSales: 1,
        confirmedSales: 1,
        pendingSales: 0,
        totalRevenue: '10.00',
        confirmedRevenue: '10.00',
        pendingRevenue: '0.00',
        cumulativeTotalSales: 1,
        cumulativeConfirmedSales: 1,
        cumulativePendingSales: 0,
        cumulativeTotalRevenue: '10.00',
        cumulativeConfirmedRevenue: '10.00',
        cumulativePendingRevenue: '0.00',
      },
      {
        period: '2026-08-02',
        totalSales: 2,
        confirmedSales: 1,
        pendingSales: 1,
        totalRevenue: '140.00',
        confirmedRevenue: '70.00',
        pendingRevenue: '70.00',
        cumulativeTotalSales: 3,
        cumulativeConfirmedSales: 2,
        cumulativePendingSales: 1,
        cumulativeTotalRevenue: '150.00',
        cumulativeConfirmedRevenue: '80.00',
        cumulativePendingRevenue: '70.00',
      },
    ]);
    const service = new SalesStatisticsService({
      query,
    } as unknown as DataSource);

    const response = await service.salesTimeseries(
      {
        granularity: StatisticsGranularity.MONTH,
        from: '2026-08-01',
        to: '2026-08-31',
        compare: 'false',
      },
      TENANT_ID,
    );

    expect(response.data.series).toHaveLength(2);
    expect(response.data.series[1].cumulativeTotalRevenue).toBe(150);
    const sql = query.mock.calls[0][0] as string;
    expect(sql).toContain('generate_series');
    expect(sql).toContain("date_trunc('day'");
    expect(sql).toContain("interval '1 day'");
    expect(sql).not.toContain("date_trunc('month', up.created_at");
    expect(sql).toContain('up.tenant_id = $3');
  });

  it('reports both client and sale totals in purchase distribution, scoped to the tenant', async () => {
    const query = jest.fn().mockResolvedValueOnce([
      { segment: '1 COMPRA', clients: 43, sales: 43, revenue: '3010.00' },
      { segment: '2 COMPRAS', clients: 2, sales: 4, revenue: '288.00' },
    ]);
    const service = new ClientStatisticsService({
      query,
    } as unknown as DataSource);

    const response = await service.clientsSegments(
      {
        granularity: StatisticsGranularity.MONTH,
        from: '2026-08-01',
        to: '2026-08-31',
        compare: 'false',
      },
      TENANT_ID,
    );

    expect(response.data.segments).toEqual([
      { segment: '1 COMPRA', clients: 43, sales: 43, revenue: 3010 },
      { segment: '2 COMPRAS', clients: 2, sales: 4, revenue: 288 },
    ]);
    expect(
      response.data.segments.reduce(
        (total: number, segment: { sales: number }) => total + segment.sales,
        0,
      ),
    ).toBe(47);
    const sql = query.mock.calls[0][0] as string;
    expect(sql).toContain('SUM(frequency)');
    expect(sql).not.toContain('client_base');
    expect(sql).toContain('up.tenant_id = $3');
    expect(sql).toContain("FILTER (WHERE up.origin = 'PAID')");
  });

  it('orders loyal clients by attended classes before purchases, scoped to the tenant', async () => {
    const query = jest.fn().mockResolvedValueOnce([]);
    const service = new ClientStatisticsService({
      query,
    } as unknown as DataSource);

    await service.clientsRanking(
      {
        granularity: StatisticsGranularity.MONTH,
        from: '2026-08-01',
        to: '2026-08-31',
        compare: 'false',
      },
      TENANT_ID,
    );

    const sql = query.mock.calls[0][0] as string;
    expect(sql).toContain(
      'ORDER BY attended DESC, bookings DESC, purchases DESC',
    );
    expect(sql).toContain('up.tenant_id = $3 AND up.deleted_at IS NULL');
    expect(sql).toContain('b.tenant_id = $3');
  });

  it('defines a new client by the first users_plans creation date, scoped to the tenant', async () => {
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
    const service = new ClientStatisticsService({
      query,
    } as unknown as DataSource);

    const response = await service.clientsSummary(
      {
        granularity: StatisticsGranularity.MONTH,
        from: '2026-09-01',
        to: '2026-09-30',
        compare: 'false',
      },
      TENANT_ID,
    );

    expect(response.data.newClients).toBe(1);
    expect(response.data.totalClients).toBe(6);

    const clientsSql = query.mock.calls[0][0] as string;
    const clientsParams = query.mock.calls[0][1] as unknown[];
    expect(clientsSql).toContain('MIN(created_at) AS first_purchase');
    expect(clientsSql).toContain('FROM users_plans');
    expect(clientsSql).not.toContain("role = 'client'");
    expect(clientsSql).toContain('WHERE tenant_id = $3 AND deleted_at IS NULL');
    expect(clientsParams).toEqual(['2026-09-01', '2026-09-30', TENANT_ID]);
  });

  it('groups occupancy by weekday, saturday and holiday schedule categories, scoped to the tenant', async () => {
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
    const service = new ClassStatisticsService({
      query,
    } as unknown as DataSource);

    const response = await service.classesOccupancy(
      {
        granularity: StatisticsGranularity.MONTH,
        from: '2026-09-01',
        to: '2026-09-30',
        compare: 'false',
      },
      TENANT_ID,
    );

    expect(response.data.weekdaySchedules).toHaveLength(1);
    expect(response.data.saturdaySchedules).toHaveLength(1);
    expect(response.data.holidaySchedules).toHaveLength(1);
    expect(response.data.saturdaySchedules[0].occupancy).toBe(66.67);

    const sql = query.mock.calls[0][0] as string;
    expect(sql).toContain('b.tenant_id = $3');
    expect(sql).not.toContain('$4');
  });

  it('adds a branch filter to classes occupancy only when branchId is provided', async () => {
    const query = jest.fn().mockResolvedValueOnce([]);
    const service = new ClassStatisticsService({
      query,
    } as unknown as DataSource);

    await service.classesOccupancy(
      {
        granularity: StatisticsGranularity.MONTH,
        from: '2026-09-01',
        to: '2026-09-30',
        compare: 'false',
        branchId: 'branch-triana',
      },
      TENANT_ID,
    );

    const sql = query.mock.calls[0][0] as string;
    const params = query.mock.calls[0][1] as unknown[];
    expect(sql).toContain('AND s.branch_id = $4');
    expect(params).toEqual([
      '2026-09-01',
      '2026-09-30',
      TENANT_ID,
      'branch-triana',
    ]);
  });
});
