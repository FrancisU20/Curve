import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { StatisticsQueryDto } from '../dto/statistics-query.dto';
import {
  StatisticsRow as Row,
  StatisticsServiceBase,
} from './statistics-service.base';
import { percentageChange, StatisticsPeriod } from '../utils/statistics-period';

@Injectable()
export class SalesStatisticsService extends StatisticsServiceBase {
  constructor(@InjectDataSource() dataSource: DataSource) {
    super(dataSource);
  }

  private async salesAggregate(from: string, to: string): Promise<Row> {
    const [row] = await this.dataSource.query(
      `
        SELECT
          COUNT(*)::int AS "totalSales",
          COUNT(*) FILTER (WHERE up.status IN ('A', 'C'))::int AS "confirmedSales",
          COUNT(*) FILTER (WHERE up.status = 'I')::int AS "pendingSales",
          COALESCE(SUM(p.base_price), 0) AS "totalRevenue",
          COALESCE(SUM(p.base_price) FILTER (WHERE up.status IN ('A', 'C')), 0) AS "confirmedRevenue",
          COALESCE(SUM(p.base_price) FILTER (WHERE up.status = 'I'), 0) AS "pendingRevenue",
          COALESCE(AVG(p.base_price), 0) AS "averageTicket",
          COALESCE(AVG(p.base_price) FILTER (WHERE up.status IN ('A', 'C')), 0) AS "confirmedAverageTicket",
          COALESCE(AVG(EXTRACT(EPOCH FROM (now() - up.created_at)) / 3600)
            FILTER (WHERE up.status = 'I'), 0) AS "averagePendingHours"
        FROM users_plans up
        JOIN plans p ON p.id = up.plan_id
        WHERE (up.created_at AT TIME ZONE 'America/Guayaquil')::date
              BETWEEN $1::date AND $2::date
      `,
      [from, to],
    );
    return row;
  }

  async buildSalesSummary(period: StatisticsPeriod) {
    const current = await this.salesAggregate(period.from, period.to);
    const previous = period.compare
      ? await this.salesAggregate(period.previousFrom, period.previousTo)
      : {};
    const totalRevenue = this.number(current.totalRevenue);
    const confirmedRevenue = this.number(current.confirmedRevenue);
    const totalSales = this.number(current.totalSales);
    const confirmedSales = this.number(current.confirmedSales);
    const previousTotalRevenue = this.number(previous.totalRevenue);
    const previousConfirmedRevenue = this.number(previous.confirmedRevenue);
    const previousTotalSales = this.number(previous.totalSales);
    const previousConfirmedSales = this.number(previous.confirmedSales);

    return {
      totalRevenue,
      totalSales,
      estimatedRevenue: totalRevenue,
      confirmedRevenue,
      pendingRevenue: this.number(current.pendingRevenue),
      estimatedSales: totalSales,
      confirmedSales,
      pendingSales: this.number(current.pendingSales),
      averageTicket: Number(this.number(current.averageTicket).toFixed(2)),
      confirmedAverageTicket: Number(
        this.number(current.confirmedAverageTicket).toFixed(2),
      ),
      confirmationRate: totalSales
        ? Number(((confirmedSales / totalSales) * 100).toFixed(2))
        : 0,
      pendingAmount: this.number(current.pendingRevenue),
      averagePendingHours: Number(
        this.number(current.averagePendingHours).toFixed(1),
      ),
      comparison: period.compare
        ? {
            revenue: {
              previous: previousTotalRevenue,
              absolute: totalRevenue - previousTotalRevenue,
              percentage: percentageChange(totalRevenue, previousTotalRevenue),
            },
            sales: {
              previous: previousTotalSales,
              absolute: totalSales - previousTotalSales,
              percentage: percentageChange(totalSales, previousTotalSales),
            },
            confirmedRevenue: {
              previous: previousConfirmedRevenue,
              absolute: confirmedRevenue - previousConfirmedRevenue,
              percentage: percentageChange(
                confirmedRevenue,
                previousConfirmedRevenue,
              ),
            },
            confirmedSales: {
              previous: previousConfirmedSales,
              absolute: confirmedSales - previousConfirmedSales,
              percentage: percentageChange(
                confirmedSales,
                previousConfirmedSales,
              ),
            },
          }
        : null,
    };
  }

  async salesSummary(query: StatisticsQueryDto) {
    const period = this.period(query);
    return this.response('Resumen de ventas.', {
      period,
      ...(await this.buildSalesSummary(period)),
      dataQuality: 'users-plans-created-at',
    });
  }

  async buildSalesTimeseries(period: StatisticsPeriod) {
    const bucket = period.granularity === 'year' ? 'month' : 'day';
    const step = bucket === 'month' ? '1 month' : '1 day';
    const rows = await this.dataSource.query(
      `
        WITH buckets AS (
          SELECT generate_series(
            date_trunc('${bucket}', $1::date::timestamp),
            date_trunc('${bucket}', $2::date::timestamp),
            interval '${step}'
          )::date AS period
        ), sales AS (
          SELECT
            date_trunc(
              '${bucket}',
              up.created_at AT TIME ZONE 'America/Guayaquil'
            )::date AS period,
            COUNT(*)::int AS "totalSales",
            COUNT(*) FILTER (WHERE up.status IN ('A', 'C'))::int AS "confirmedSales",
            COUNT(*) FILTER (WHERE up.status = 'I')::int AS "pendingSales",
            COALESCE(SUM(p.base_price), 0) AS "totalRevenue",
            COALESCE(SUM(p.base_price) FILTER (WHERE up.status IN ('A', 'C')), 0) AS "confirmedRevenue",
            COALESCE(SUM(p.base_price) FILTER (WHERE up.status = 'I'), 0) AS "pendingRevenue"
          FROM users_plans up
          JOIN plans p ON p.id = up.plan_id
          WHERE (up.created_at AT TIME ZONE 'America/Guayaquil')::date
                BETWEEN $1::date AND $2::date
          GROUP BY 1
        )
        SELECT
          buckets.period,
          COALESCE(sales."totalSales", 0)::int AS "totalSales",
          COALESCE(sales."confirmedSales", 0)::int AS "confirmedSales",
          COALESCE(sales."pendingSales", 0)::int AS "pendingSales",
          COALESCE(sales."totalRevenue", 0) AS "totalRevenue",
          COALESCE(sales."confirmedRevenue", 0) AS "confirmedRevenue",
          COALESCE(sales."pendingRevenue", 0) AS "pendingRevenue",
          SUM(COALESCE(sales."totalSales", 0))
            OVER (ORDER BY buckets.period)::int AS "cumulativeTotalSales",
          SUM(COALESCE(sales."confirmedSales", 0))
            OVER (ORDER BY buckets.period)::int AS "cumulativeConfirmedSales",
          SUM(COALESCE(sales."pendingSales", 0))
            OVER (ORDER BY buckets.period)::int AS "cumulativePendingSales",
          SUM(COALESCE(sales."totalRevenue", 0))
            OVER (ORDER BY buckets.period) AS "cumulativeTotalRevenue",
          SUM(COALESCE(sales."confirmedRevenue", 0))
            OVER (ORDER BY buckets.period) AS "cumulativeConfirmedRevenue",
          SUM(COALESCE(sales."pendingRevenue", 0))
            OVER (ORDER BY buckets.period) AS "cumulativePendingRevenue"
        FROM buckets
        LEFT JOIN sales USING (period)
        ORDER BY buckets.period
      `,
      [period.from, period.to],
    );
    return rows.map((row: Row) => ({
      period: row.period,
      sales: this.number(row.totalSales),
      revenue: this.number(row.totalRevenue),
      totalSales: this.number(row.totalSales),
      totalRevenue: this.number(row.totalRevenue),
      estimatedSales: this.number(row.totalSales),
      confirmedSales: this.number(row.confirmedSales),
      pendingSales: this.number(row.pendingSales),
      estimatedRevenue: this.number(row.totalRevenue),
      confirmedRevenue: this.number(row.confirmedRevenue),
      pendingRevenue: this.number(row.pendingRevenue),
      cumulativeTotalSales: this.number(row.cumulativeTotalSales),
      cumulativeConfirmedSales: this.number(row.cumulativeConfirmedSales),
      cumulativePendingSales: this.number(row.cumulativePendingSales),
      cumulativeTotalRevenue: this.number(row.cumulativeTotalRevenue),
      cumulativeConfirmedRevenue: this.number(row.cumulativeConfirmedRevenue),
      cumulativePendingRevenue: this.number(row.cumulativePendingRevenue),
    }));
  }

  async salesTimeseries(query: StatisticsQueryDto) {
    const period = this.period(query);
    return this.response('Serie temporal de ventas.', {
      period,
      series: await this.buildSalesTimeseries(period),
      dataQuality: 'users-plans-created-at',
    });
  }

  async buildSalesByPlan(period: StatisticsPeriod) {
    const rows = await this.dataSource.query(
      `
        SELECT
          p.id AS "planId",
          p.name AS "planName",
          COUNT(*)::int AS "totalSales",
          COUNT(*) FILTER (WHERE up.status IN ('A', 'C'))::int AS "confirmedSales",
          COUNT(*) FILTER (WHERE up.status = 'I')::int AS "pendingSales",
          COALESCE(SUM(p.base_price), 0) AS "totalRevenue",
          COALESCE(SUM(p.base_price) FILTER (WHERE up.status IN ('A', 'C')), 0) AS "confirmedRevenue",
          COALESCE(SUM(p.base_price) FILTER (WHERE up.status = 'I'), 0) AS "pendingRevenue",
          COALESCE(AVG(p.base_price), 0) AS "averageTicket"
        FROM users_plans up
        JOIN plans p ON p.id = up.plan_id
        WHERE (up.created_at AT TIME ZONE 'America/Guayaquil')::date
              BETWEEN $1::date AND $2::date
        GROUP BY p.id, p.name
        ORDER BY "confirmedSales" DESC, "confirmedRevenue" DESC,
                 "pendingSales" DESC, p.name
      `,
      [period.from, period.to],
    );
    const total = rows.reduce(
      (sum: number, row: Row) => sum + this.number(row.confirmedSales),
      0,
    );
    return rows.map((row: Row) => ({
      planId: row.planId,
      planName: row.planName,
      sales: this.number(row.totalSales),
      revenue: this.number(row.totalRevenue),
      totalSales: this.number(row.totalSales),
      totalRevenue: this.number(row.totalRevenue),
      estimatedSales: this.number(row.totalSales),
      confirmedSales: this.number(row.confirmedSales),
      pendingSales: this.number(row.pendingSales),
      estimatedRevenue: this.number(row.totalRevenue),
      confirmedRevenue: this.number(row.confirmedRevenue),
      pendingRevenue: this.number(row.pendingRevenue),
      averageTicket: Number(this.number(row.averageTicket).toFixed(2)),
      share: total
        ? Number(((this.number(row.confirmedSales) / total) * 100).toFixed(2))
        : 0,
    }));
  }

  async salesByPlan(query: StatisticsQueryDto) {
    const period = this.period(query);
    return this.response('Ventas agrupadas por plan.', {
      period,
      plans: await this.buildSalesByPlan(period),
      dataQuality: 'users-plans-created-at',
    });
  }
}
