import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  AttendanceStatus,
  StatisticsExportDomain,
  StatisticsExportQueryDto,
  StatisticsQueryDto,
} from './dto/statistics-query.dto';
import {
  percentageChange,
  resolveStatisticsPeriod,
  StatisticsPeriod,
} from './utils/statistics-period';

type Row = Record<string, any>;

@Injectable()
export class AdminStatisticsService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  private response<T>(message: string, data: T): StandardResponse<T> {
    return new StandardResponse(true, message, data, 200);
  }

  private number(value: unknown): number {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private period(query: StatisticsQueryDto): StatisticsPeriod {
    return resolveStatisticsPeriod(query);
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

  async overview(query: StatisticsQueryDto) {
    const period = this.period(query);
    const [
      sales,
      memberships,
      classes,
      clients,
      plans,
      classRanking,
      clientRanking,
      series,
    ] = await Promise.all([
      this.buildSalesSummary(period),
      this.buildMembershipsSummary(period),
      this.buildClassesSummary(period),
      this.buildClientsSummary(period),
      this.buildSalesByPlan(period),
      this.buildClassesRanking(period, 5),
      this.buildClientsRanking(period, 5),
      this.buildSalesTimeseries(period),
    ]);

    return this.response('Resumen estadístico administrativo.', {
      period,
      sales,
      memberships,
      classes,
      clients,
      topPlans: plans.filter((plan) => plan.confirmedSales > 0).slice(0, 5),
      topClasses: classRanking,
      loyalClients: clientRanking,
      salesSeries: series,
      dataQuality: {
        level: 'exact',
        definition:
          'Los totales incluyen todas las contrataciones del periodo. Las confirmadas incluyen estados A y C; I permanece por confirmar. El ingreso usa el precio del plan asociado.',
      },
    });
  }

  private async buildSalesSummary(period: StatisticsPeriod) {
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

  private async buildSalesTimeseries(period: StatisticsPeriod) {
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

  private async buildSalesByPlan(period: StatisticsPeriod) {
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

  private async buildMembershipsSummary(period: StatisticsPeriod) {
    const [created] = await this.dataSource.query(
      `
        SELECT
          COUNT(*)::int AS created,
          COUNT(*)::int AS estimated,
          COUNT(*) FILTER (WHERE status IN ('A', 'C'))::int AS confirmed,
          COUNT(*) FILTER (WHERE status = 'A')::int AS active,
          COUNT(*) FILTER (WHERE status = 'I')::int AS pending,
          COUNT(*) FILTER (WHERE status = 'C')::int AS completed,
          COALESCE(SUM(scheduled_classes), 0)::int AS "consumedClasses"
        FROM users_plans
        WHERE (created_at AT TIME ZONE 'America/Guayaquil')::date
              BETWEEN $1::date AND $2::date
      `,
      [period.from, period.to],
    );
    return {
      created: this.number(created.created),
      estimated: this.number(created.estimated),
      confirmed: this.number(created.confirmed),
      active: this.number(created.active),
      pending: this.number(created.pending),
      completed: this.number(created.completed),
      consumedClasses: this.number(created.consumedClasses),
    };
  }

  async membershipsSummary(query: StatisticsQueryDto) {
    const period = this.period(query);
    return this.response('Resumen de membresías.', {
      period,
      ...(await this.buildMembershipsSummary(period)),
      dataQuality: 'users-plans-created-in-period',
    });
  }

  async membershipsUtilization(query: StatisticsQueryDto) {
    const period = this.period(query);
    const rows = await this.dataSource.query(
      `
        SELECT
          p.id AS "planId",
          p.name AS "planName",
          COUNT(up.id)::int AS memberships,
          COALESCE(SUM(up.scheduled_classes), 0)::int AS consumed,
          COALESCE(SUM(p.classes_count), 0)::int AS contracted,
          COALESCE(AVG(
            CASE WHEN p.classes_count > 0
              THEN up.scheduled_classes::numeric / p.classes_count * 100
              ELSE 0 END
          ), 0) AS utilization,
          COUNT(*) FILTER (
            WHERE up.status = 'C' AND up.scheduled_classes < p.classes_count
          )::int AS "completedWithUnusedCredits"
        FROM users_plans up
        JOIN plans p ON p.id = up.plan_id
        WHERE (up.created_at AT TIME ZONE 'America/Guayaquil')::date
              BETWEEN $1::date AND $2::date
          AND up.status IN ('A', 'C')
        GROUP BY p.id, p.name
        ORDER BY utilization DESC, memberships DESC
      `,
      [period.from, period.to],
    );
    return this.response('Utilización de membresías.', {
      period,
      plans: rows.map((row: Row) => ({
        ...row,
        memberships: this.number(row.memberships),
        consumed: this.number(row.consumed),
        contracted: this.number(row.contracted),
        utilization: Number(this.number(row.utilization).toFixed(2)),
        completedWithUnusedCredits: this.number(row.completedWithUnusedCredits),
      })),
      dataQuality: 'current-plan-snapshot',
    });
  }

  async membershipsRenewals(query: StatisticsQueryDto) {
    const period = this.period(query);
    const [summary] = await this.dataSource.query(
      `
        WITH ordered AS (
          SELECT
            user_id,
            created_at AS purchased_at,
            LAG(created_at) OVER (PARTITION BY user_id ORDER BY created_at, id) AS previous_at
          FROM users_plans
        )
        SELECT
          COUNT(*) FILTER (WHERE previous_at IS NOT NULL)::int AS renewals,
          COUNT(DISTINCT user_id) FILTER (WHERE previous_at IS NOT NULL)::int AS "renewedClients",
          COALESCE(AVG(EXTRACT(EPOCH FROM (purchased_at - previous_at)) / 86400)
            FILTER (WHERE previous_at IS NOT NULL), 0) AS "averageDaysBetweenPurchases"
        FROM ordered
        WHERE (purchased_at AT TIME ZONE 'America/Guayaquil')::date
              BETWEEN $1::date AND $2::date
      `,
      [period.from, period.to],
    );
    return this.response('Renovaciones de membresías.', {
      period,
      renewals: this.number(summary.renewals),
      renewedClients: this.number(summary.renewedClients),
      averageDaysBetweenPurchases: Number(
        this.number(summary.averageDaysBetweenPurchases).toFixed(1),
      ),
      dataQuality: 'users-plans-created-at',
    });
  }

  private async buildClassesSummary(period: StatisticsPeriod) {
    const [row] = await this.dataSource.query(
      `
        WITH per_class AS (
          SELECT
            c.id,
            c.available_classes,
            COUNT(uc.id) FILTER (WHERE uc.status <> 'X')::int AS booked,
            COUNT(uc.id) FILTER (WHERE uc.status = 'C')::int AS completed,
            COUNT(uc.id) FILTER (WHERE uc.attendance_status = 'ATTENDED')::int AS attended,
            COUNT(uc.id) FILTER (WHERE uc.attendance_status = 'NO_SHOW')::int AS no_show,
            COUNT(uc.id) FILTER (WHERE uc.status = 'X')::int AS cancelled
          FROM classes c
          LEFT JOIN users_classes uc ON uc.class_id = c.id
          WHERE c.class_date BETWEEN $1::date AND $2::date
          GROUP BY c.id, c.available_classes
        )
        SELECT
          COUNT(*)::int AS classes,
          COALESCE(SUM(booked), 0)::int AS bookings,
          COALESCE(SUM(completed), 0)::int AS "completedReservations",
          COALESCE(SUM(attended), 0)::int AS attended,
          COALESCE(SUM(no_show), 0)::int AS "noShow",
          COALESCE(SUM(cancelled), 0)::int AS cancelled,
          COALESCE(SUM(available_classes + booked), 0)::int AS "calculatedCapacity",
          COUNT(*) FILTER (WHERE available_classes = 0)::int AS "fullClasses",
          COUNT(*) FILTER (WHERE booked = 0)::int AS "emptyClasses",
          COALESCE(
            SUM(booked)::numeric / NULLIF(SUM(available_classes + booked), 0) * 100,
            0
          ) AS occupancy
        FROM per_class
      `,
      [period.from, period.to],
    );
    const bookings = this.number(row.bookings);
    const cancelled = this.number(row.cancelled);
    return {
      classes: this.number(row.classes),
      bookings,
      completedReservations: this.number(row.completedReservations),
      attended: this.number(row.attended),
      noShow: this.number(row.noShow),
      cancelled,
      calculatedCapacity: this.number(row.calculatedCapacity),
      occupancy: Number(this.number(row.occupancy).toFixed(2)),
      cancellationRate:
        bookings + cancelled > 0
          ? Number(((cancelled / (bookings + cancelled)) * 100).toFixed(2))
          : 0,
      fullClasses: this.number(row.fullClasses),
      emptyClasses: this.number(row.emptyClasses),
    };
  }

  async classesSummary(query: StatisticsQueryDto) {
    const period = this.period(query);
    return this.response('Resumen de clases.', {
      period,
      ...(await this.buildClassesSummary(period)),
      dataQuality: 'recorded-events',
      definition:
        'Asistencia y no-show provienen exclusivamente del marcado explícito; una reserva completada se informa aparte y no implica asistencia.',
    });
  }

  async classesTimeseries(query: StatisticsQueryDto) {
    const period = this.period(query);
    const rows = await this.dataSource.query(
      `
        SELECT
          date_trunc('${period.granularity}', c.class_date::timestamp)::date AS period,
          COUNT(DISTINCT c.id)::int AS classes,
          COUNT(uc.id) FILTER (WHERE uc.status <> 'X')::int AS bookings,
          COUNT(uc.id) FILTER (WHERE uc.attendance_status = 'ATTENDED')::int AS attended,
          COUNT(uc.id) FILTER (WHERE uc.attendance_status = 'NO_SHOW')::int AS "noShow",
          COUNT(uc.id) FILTER (WHERE uc.status = 'X')::int AS cancelled
        FROM classes c
        LEFT JOIN users_classes uc ON uc.class_id = c.id
        WHERE c.class_date BETWEEN $1::date AND $2::date
        GROUP BY 1
        ORDER BY 1
      `,
      [period.from, period.to],
    );
    return this.response('Serie temporal de clases.', {
      period,
      series: rows.map((row: Row) => ({
        period: row.period,
        classes: this.number(row.classes),
        bookings: this.number(row.bookings),
        attended: this.number(row.attended),
        noShow: this.number(row.noShow),
        cancelled: this.number(row.cancelled),
      })),
      dataQuality: 'recorded-events',
    });
  }

  private async buildClassesRanking(period: StatisticsPeriod, limit = 20) {
    const rows = await this.dataSource.query(
      `
        SELECT
          c.id AS "classId",
          c.class_date AS date,
          s.start_hour AS "startHour",
          s.end_hour AS "endHour",
          s.day_category AS "dayCategory",
          COUNT(uc.id) FILTER (WHERE uc.status <> 'X')::int AS booked,
          COUNT(uc.id) FILTER (WHERE uc.status = 'C')::int AS "completedReservations",
          COUNT(uc.id) FILTER (WHERE uc.attendance_status = 'ATTENDED')::int AS attended,
          COUNT(uc.id) FILTER (WHERE uc.attendance_status = 'NO_SHOW')::int AS "noShow",
          COUNT(uc.id) FILTER (WHERE uc.status = 'X')::int AS cancelled,
          (c.available_classes + COUNT(uc.id) FILTER (WHERE uc.status <> 'X'))::int AS "calculatedCapacity",
          COALESCE(
            COUNT(uc.id) FILTER (WHERE uc.status <> 'X')::numeric /
            NULLIF(c.available_classes + COUNT(uc.id) FILTER (WHERE uc.status <> 'X'), 0) * 100,
            0
          ) AS occupancy
        FROM classes c
        JOIN schedules s ON s.id = c.schedule_id
        LEFT JOIN users_classes uc ON uc.class_id = c.id
        WHERE c.class_date BETWEEN $1::date AND $2::date
        GROUP BY c.id, c.class_date, c.available_classes,
                 s.start_hour, s.end_hour, s.day_category
        ORDER BY attended DESC, "completedReservations" DESC, booked DESC,
                 occupancy DESC, c.class_date DESC
        LIMIT $3
      `,
      [period.from, period.to, limit],
    );
    return rows.map((row: Row) => ({
      ...row,
      booked: this.number(row.booked),
      completedReservations: this.number(row.completedReservations),
      attended: this.number(row.attended),
      noShow: this.number(row.noShow),
      cancelled: this.number(row.cancelled),
      calculatedCapacity: this.number(row.calculatedCapacity),
      occupancy: Number(this.number(row.occupancy).toFixed(2)),
    }));
  }

  async classesRanking(query: StatisticsQueryDto) {
    const period = this.period(query);
    return this.response('Ranking de clases por demanda.', {
      period,
      classes: await this.buildClassesRanking(period),
      dataQuality: 'recorded-events',
    });
  }

  async markAttendance(
    reservationId: string,
    status: AttendanceStatus,
    actorEmail: string,
  ) {
    const [actor] = await this.dataSource.query(
      `SELECT id FROM users WHERE lower(email) = lower($1) LIMIT 1`,
      [actorEmail],
    );
    const rows = await this.dataSource.query(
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
      [reservationId, status, actor?.id ?? null],
    );
    if (!rows.length) {
      throw new NotFoundException('La reserva indicada no existe.');
    }
    return this.response('Asistencia actualizada.', rows[0]);
  }

  async classesOccupancy(query: StatisticsQueryDto) {
    const period = this.period(query);
    const rows = await this.dataSource.query(
      `
        WITH per_class AS (
          SELECT
            c.id,
            c.schedule_id,
            c.available_classes,
            COUNT(uc.id) FILTER (WHERE uc.status <> 'X')::int AS booked
          FROM classes c
          LEFT JOIN users_classes uc ON uc.class_id = c.id
          WHERE c.class_date BETWEEN $1::date AND $2::date
          GROUP BY c.id, c.schedule_id, c.available_classes
        )
        SELECT
          s.id AS "scheduleId",
          s.day_category AS "dayCategory",
          s.start_hour AS "startHour",
          s.end_hour AS "endHour",
          COUNT(pc.id)::int AS classes,
          COALESCE(SUM(pc.booked), 0)::int AS booked,
          COALESCE(SUM(pc.available_classes + pc.booked), 0)::int AS capacity,
          COALESCE(
            SUM(pc.booked)::numeric /
            NULLIF(SUM(pc.available_classes + pc.booked), 0) * 100,
            0
          ) AS occupancy
        FROM schedules s
        JOIN per_class pc ON pc.schedule_id = s.id
        GROUP BY s.id, s.day_category, s.start_hour, s.end_hour
        ORDER BY
          CASE s.day_category WHEN 'W' THEN 1 WHEN 'S' THEN 2 ELSE 3 END,
          s.start_hour, s.end_hour
      `,
      [period.from, period.to],
    );
    const schedules = rows.map((row: Row) => ({
      ...row,
      classes: this.number(row.classes),
      booked: this.number(row.booked),
      capacity: this.number(row.capacity),
      occupancy: Number(this.number(row.occupancy).toFixed(2)),
    }));
    const weekdaySchedules = schedules.filter(
      (schedule: Row) => schedule.dayCategory === 'W',
    );
    const saturdaySchedules = schedules.filter(
      (schedule: Row) => schedule.dayCategory === 'S',
    );
    const holidaySchedules = schedules.filter(
      (schedule: Row) => schedule.dayCategory === 'H',
    );
    return this.response('Ocupación por horario.', {
      period,
      schedules,
      weekdaySchedules,
      saturdaySchedules,
      holidaySchedules,
      dataQuality: 'capacity-calculated',
      definition:
        'La capacidad se calcula con cupos disponibles más reservas vigentes. W corresponde a lunes-viernes, S a sábados y H a feriados; los horarios provienen de schedules.',
    });
  }

  private async buildClientsSummary(period: StatisticsPeriod) {
    const [row] = await this.dataSource.query(
      `
        WITH first_purchases AS (
          SELECT user_id, MIN(created_at) AS first_purchase
          FROM users_plans
          GROUP BY user_id
        )
        SELECT
          (SELECT COUNT(*) FROM users)::int AS "totalUsers",
          (SELECT COUNT(*) FROM first_purchases
            WHERE (first_purchase AT TIME ZONE 'America/Guayaquil')::date <= $2::date
          )::int AS "totalClients",
          (SELECT COUNT(*) FROM first_purchases
            WHERE (first_purchase AT TIME ZONE 'America/Guayaquil')::date
                  BETWEEN $1::date AND $2::date
          )::int AS "newClients",
          (SELECT COUNT(DISTINCT user_id) FROM users_plans
            WHERE (created_at AT TIME ZONE 'America/Guayaquil')::date
                  BETWEEN $1::date AND $2::date
          )::int AS "buyingClients",
          (SELECT COUNT(DISTINCT ns.user_id)
            FROM users_nutritional_sheets ns
            JOIN first_purchases fp ON fp.user_id = ns.user_id
            WHERE (fp.first_purchase AT TIME ZONE 'America/Guayaquil')::date <= $2::date
          )::int AS "clientsWithNutrition",
          (SELECT COUNT(*) FROM users u
            JOIN first_purchases fp ON fp.user_id = u.id
            WHERE (fp.first_purchase AT TIME ZONE 'America/Guayaquil')::date <= $2::date
              AND u.photo IS NOT NULL AND u.photo <> ''
          )::int AS "clientsWithPhoto"
      `,
      [period.from, period.to],
    );
    const totalClients = this.number(row.totalClients);
    return {
      totalUsers: this.number(row.totalUsers),
      totalClients,
      newClients: this.number(row.newClients),
      buyingClients: this.number(row.buyingClients),
      clientsWithNutrition: this.number(row.clientsWithNutrition),
      nutritionAdoption: totalClients
        ? Number(
            (
              (this.number(row.clientsWithNutrition) / totalClients) *
              100
            ).toFixed(2),
          )
        : 0,
      profilePhotoCompletion: totalClients
        ? Number(
            ((this.number(row.clientsWithPhoto) / totalClients) * 100).toFixed(
              2,
            ),
          )
        : 0,
    };
  }

  async clientsSummary(query: StatisticsQueryDto) {
    const period = this.period(query);
    return this.response('Resumen de clientas.', {
      period,
      ...(await this.buildClientsSummary(period)),
      dataQuality: 'first-users-plan-created-at',
    });
  }

  private async buildClientsRanking(period: StatisticsPeriod, limit = 20) {
    const rows = await this.dataSource.query(
      `
        WITH sales AS (
          SELECT up.user_id, COUNT(*)::int AS purchases,
                 COALESCE(SUM(p.base_price), 0) AS revenue,
                 MAX(up.created_at) AS last_purchase
          FROM users_plans up
          JOIN plans p ON p.id = up.plan_id
          WHERE (up.created_at AT TIME ZONE 'America/Guayaquil')::date
                BETWEEN $1::date AND $2::date
          GROUP BY up.user_id
        ), activity AS (
          SELECT uc.user_id,
                 COUNT(*) FILTER (WHERE uc.status <> 'X')::int AS bookings,
                 COUNT(*) FILTER (WHERE uc.status = 'C')::int AS completed,
                 COUNT(*) FILTER (WHERE uc.attendance_status = 'ATTENDED')::int AS attended,
                 COUNT(*) FILTER (WHERE uc.status = 'X')::int AS cancelled,
                 MAX(c.class_date) FILTER (WHERE uc.status <> 'X') AS last_class
          FROM users_classes uc
          JOIN classes c ON c.id = uc.class_id
          WHERE c.class_date BETWEEN $1::date AND $2::date
          GROUP BY uc.user_id
        )
        SELECT
          u.id AS "userId", u.name, u.lastname,
          COALESCE(s.purchases, 0)::int AS purchases,
          COALESCE(s.revenue, 0) AS revenue,
          COALESCE(a.bookings, 0)::int AS bookings,
          COALESCE(a.completed, 0)::int AS "completedReservations",
          COALESCE(a.attended, 0)::int AS attended,
          COALESCE(a.cancelled, 0)::int AS cancelled,
          s.last_purchase AS "lastPurchase",
          a.last_class AS "lastClass"
        FROM users u
        LEFT JOIN sales s ON s.user_id = u.id
        LEFT JOIN activity a ON a.user_id = u.id
        WHERE EXISTS (SELECT 1 FROM users_plans up WHERE up.user_id = u.id)
          AND (s.user_id IS NOT NULL OR a.user_id IS NOT NULL)
        ORDER BY attended DESC, bookings DESC, purchases DESC, revenue DESC, cancelled ASC
        LIMIT $3
      `,
      [period.from, period.to, limit],
    );

    return rows.map((row: Row, index: number) => {
      const purchases = this.number(row.purchases);
      const revenue = this.number(row.revenue);
      const bookings = this.number(row.bookings);
      const cancelled = this.number(row.cancelled);
      const cancellationRate =
        bookings + cancelled ? cancelled / (bookings + cancelled) : 0;
      return {
        ...row,
        rank: index + 1,
        purchases,
        revenue,
        bookings,
        completedReservations: this.number(row.completedReservations),
        attended: this.number(row.attended),
        cancelled,
        cancellationRate: Number((cancellationRate * 100).toFixed(2)),
      };
    });
  }

  async clientsRanking(query: StatisticsQueryDto) {
    const period = this.period(query);
    return this.response('Ranking de clientas por actividad registrada.', {
      period,
      clients: await this.buildClientsRanking(period),
      order:
        'Asistencias marcadas, reservas, compras, ingresos y menor cantidad de cancelaciones.',
      dataQuality: 'recorded-purchases-and-activity',
    });
  }

  async clientsRetention(query: StatisticsQueryDto) {
    const period = this.period(query);
    const [row] = await this.dataSource.query(
      `
        WITH ordered AS (
          SELECT user_id, created_at AS purchased_at,
                 ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at, id) AS purchase_number,
                 MIN(created_at) OVER (PARTITION BY user_id) AS first_purchase
          FROM users_plans
        ), cohorts AS (
          SELECT user_id, first_purchase,
                 MIN(purchased_at) FILTER (WHERE purchase_number > 1) AS second_purchase
          FROM ordered
          GROUP BY user_id, first_purchase
        )
        SELECT
          COUNT(*)::int AS clients,
          COUNT(*) FILTER (WHERE second_purchase IS NOT NULL)::int AS renewed,
          COUNT(*) FILTER (WHERE second_purchase <= first_purchase + interval '30 days')::int AS "retained30",
          COUNT(*) FILTER (WHERE second_purchase <= first_purchase + interval '60 days')::int AS "retained60",
          COUNT(*) FILTER (WHERE second_purchase <= first_purchase + interval '90 days')::int AS "retained90"
        FROM cohorts
        WHERE (first_purchase AT TIME ZONE 'America/Guayaquil')::date
              BETWEEN $1::date AND $2::date
      `,
      [period.from, period.to],
    );
    const clients = this.number(row.clients);
    const rate = (value: unknown) =>
      clients ? Number(((this.number(value) / clients) * 100).toFixed(2)) : 0;
    return this.response('Retención por renovación.', {
      period,
      clients,
      renewed: this.number(row.renewed),
      renewalRate: rate(row.renewed),
      retained30: rate(row.retained30),
      retained60: rate(row.retained60),
      retained90: rate(row.retained90),
      dataQuality: 'users-plans-created-at',
    });
  }

  async clientsCohorts(query: StatisticsQueryDto) {
    const period = this.period(query);
    const rows = await this.dataSource.query(
      `
        WITH sales AS (
          SELECT user_id,
                 date_trunc('month', created_at AT TIME ZONE 'America/Guayaquil')::date AS sale_month,
                 MIN(date_trunc('month', created_at AT TIME ZONE 'America/Guayaquil')::date)
                   OVER (PARTITION BY user_id) AS cohort_month
          FROM users_plans
        ), distinct_activity AS (
          SELECT DISTINCT user_id, cohort_month, sale_month FROM sales
        )
        SELECT
          cohort_month AS "cohortMonth",
          (
            EXTRACT(YEAR FROM age(sale_month, cohort_month)) * 12 +
            EXTRACT(MONTH FROM age(sale_month, cohort_month))
          )::int AS "monthsSince",
          COUNT(DISTINCT user_id)::int AS clients
        FROM distinct_activity
        WHERE cohort_month BETWEEN date_trunc('month', $1::date)::date
                               AND date_trunc('month', $2::date)::date
        GROUP BY cohort_month, "monthsSince"
        ORDER BY cohort_month, "monthsSince"
      `,
      [period.from, period.to],
    );
    return this.response('Cohortes de compra y renovación.', {
      period,
      cohorts: rows.map((row: Row) => ({
        cohortMonth: row.cohortMonth,
        monthsSince: this.number(row.monthsSince),
        clients: this.number(row.clients),
      })),
      dataQuality: 'users-plans-created-at',
    });
  }

  async clientsSegments(query: StatisticsQueryDto) {
    const period = this.period(query);
    const rows = await this.dataSource.query(
      `
        WITH client_sales AS (
          SELECT up.user_id AS id,
                 COUNT(up.id)::int AS frequency,
                 COALESCE(SUM(p.base_price), 0) AS monetary
          FROM users_plans up
          JOIN plans p ON p.id = up.plan_id
          WHERE (up.created_at AT TIME ZONE 'America/Guayaquil')::date
                BETWEEN $1::date AND $2::date
          GROUP BY up.user_id
        ), segmented AS (
          SELECT *,
            CASE
              WHEN frequency = 1 THEN '1 COMPRA'
              WHEN frequency = 2 THEN '2 COMPRAS'
              ELSE '3+ COMPRAS'
            END AS segment,
            LEAST(frequency, 3) AS bucket_order
          FROM client_sales
        )
        SELECT segment, COUNT(*)::int AS clients,
               COALESCE(SUM(frequency), 0)::int AS sales,
               COALESCE(SUM(monetary), 0) AS revenue
        FROM segmented
        GROUP BY segment, bucket_order
        ORDER BY bucket_order
      `,
      [period.from, period.to],
    );
    return this.response('Distribución por compras registradas.', {
      period,
      segments: rows.map((row: Row) => ({
        segment: row.segment,
        clients: this.number(row.clients),
        sales: this.number(row.sales),
        revenue: this.number(row.revenue),
      })),
      dataQuality: 'users-plans-created-at',
    });
  }

  private async buildOperationsAlerts(period: StatisticsPeriod) {
    const [row] = await this.dataSource.query(
      `
        SELECT
          (SELECT COUNT(*) FROM users_plans
            WHERE status = 'I'
              AND created_at < now() - interval '24 hours')::int AS "pendingOver24h",
          (SELECT COUNT(*) FROM users_plans
            WHERE status = 'I'
              AND created_at < now() - interval '72 hours')::int AS "pendingOver72h",
          (SELECT COUNT(*) FROM users_plans
            WHERE status = 'A'
              AND plan_end BETWEEN (now() AT TIME ZONE 'America/Guayaquil')::date
                               AND (now() AT TIME ZONE 'America/Guayaquil')::date + 7)::int AS "plansExpiring7d",
          (SELECT COUNT(*) FROM users_plans
            WHERE status = 'A'
              AND plan_end < (now() AT TIME ZONE 'America/Guayaquil')::date)::int AS "activeExpired",
          (SELECT COUNT(*) FROM classes
            WHERE class_date BETWEEN (now() AT TIME ZONE 'America/Guayaquil')::date
                                 AND (now() AT TIME ZONE 'America/Guayaquil')::date + 7
              AND available_classes <= 1)::int AS "classesAlmostFull",
          (SELECT COUNT(*) FROM classes c
            WHERE c.class_date BETWEEN (now() AT TIME ZONE 'America/Guayaquil')::date
                                   AND (now() AT TIME ZONE 'America/Guayaquil')::date + 7
              AND NOT EXISTS (
                SELECT 1 FROM users_classes uc WHERE uc.class_id = c.id AND uc.status <> 'X'
              ))::int AS "upcomingEmptyClasses",
          (SELECT COUNT(*) FROM users_plans up JOIN plans p ON p.id = up.plan_id
            WHERE up.scheduled_classes > p.classes_count)::int AS "overconsumedPlans"
      `,
    );
    return {
      pendingOver24h: this.number(row.pendingOver24h),
      pendingOver72h: this.number(row.pendingOver72h),
      plansExpiring7d: this.number(row.plansExpiring7d),
      activeExpired: this.number(row.activeExpired),
      classesAlmostFull: this.number(row.classesAlmostFull),
      upcomingEmptyClasses: this.number(row.upcomingEmptyClasses),
      overconsumedPlans: this.number(row.overconsumedPlans),
      scope: 'current-operational-state',
      requestedPeriod: { from: period.from, to: period.to },
    };
  }

  async operationsAlerts(query: StatisticsQueryDto) {
    const period = this.period(query);
    return this.response(
      'Alertas operativas.',
      await this.buildOperationsAlerts(period),
    );
  }

  async dataQuality(query: StatisticsQueryDto) {
    const period = this.period(query);
    const [row] = await this.dataSource.query(
      `
      SELECT
        (SELECT COUNT(*) FROM users_plans
          WHERE status = 'A'
            AND plan_end < (now() AT TIME ZONE 'America/Guayaquil')::date)::int AS "activeExpired",
        (SELECT COUNT(*) FROM users_plans up JOIN plans p ON p.id = up.plan_id
          WHERE up.scheduled_classes > p.classes_count)::int AS "overconsumedPlans",
        (SELECT COUNT(*) FROM classes WHERE available_classes < 0)::int AS "negativeAvailability",
        (SELECT COUNT(*) FROM users_plans WHERE payment_photo IS NULL OR payment_photo = '')::int AS "missingPaymentProof",
        (SELECT COUNT(*) FROM (
          SELECT user_id FROM users_plans WHERE status = 'I' GROUP BY user_id HAVING COUNT(*) > 1
        ) duplicated)::int AS "usersWithMultiplePending",
        (SELECT COUNT(*) FROM users WHERE role = 'client' AND (email IS NULL OR dni_number IS NULL))::int AS "incompleteIdentity"
      `,
    );
    const checks = Object.entries(row).map(([key, value]) => {
      return {
        key,
        count: this.number(value),
        informational: false,
        healthy: this.number(value) === 0,
      };
    });
    return this.response('Controles de calidad de datos.', {
      period,
      checks,
      healthy: checks.every((check) => check.healthy),
    });
  }

  async options() {
    const [plans, schedules] = await Promise.all([
      this.dataSource.query(
        `SELECT id, name, base_price AS "basePrice", classes_count AS "classesCount" FROM plans ORDER BY name`,
      ),
      this.dataSource.query(
        `SELECT id, day_category AS "dayCategory", start_hour AS "startHour", end_hour AS "endHour" FROM schedules ORDER BY start_hour`,
      ),
    ]);
    return this.response('Opciones para filtros estadísticos.', {
      plans: plans.map((row: Row) => ({
        ...row,
        basePrice: this.number(row.basePrice),
        classesCount: this.number(row.classesCount),
      })),
      schedules,
      granularities: ['day', 'week', 'month', 'year'],
      timezone: 'America/Guayaquil',
    });
  }

  async export(query: StatisticsExportQueryDto) {
    const period = this.period(query);
    let rows: Row[] = [];
    if (query.domain === StatisticsExportDomain.SALES) {
      rows = await this.buildSalesByPlan(period);
    } else if (query.domain === StatisticsExportDomain.PLANS) {
      rows = await this.buildSalesByPlan(period);
    } else if (query.domain === StatisticsExportDomain.CLASSES) {
      rows = await this.buildClassesRanking(period, 1000);
    } else if (query.domain === StatisticsExportDomain.CLIENTS) {
      rows = await this.buildClientsRanking(period, 1000);
    }

    return this.response('Datos preparados para exportación.', {
      period,
      domain: query.domain,
      columns: rows.length ? Object.keys(rows[0]) : [],
      rows,
    });
  }
}
