import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { StatisticsQueryDto } from '../dto/statistics-query.dto';
import { StatisticsPeriod } from '../utils/statistics-period';
import {
  StatisticsRow as Row,
  StatisticsServiceBase,
} from './statistics-service.base';

@Injectable()
export class ClassStatisticsService extends StatisticsServiceBase {
  constructor(@InjectDataSource() dataSource: DataSource) {
    super(dataSource);
  }

  // Clases no tienen tenant_id propio: se resuelven vía schedule → branch →
  // tenant. branchId es opcional (sin filtro = consolidado del tenant); a
  // diferencia de ventas/membresías, aquí sí existe una dimensión real de
  // sucursal.
  private branchFilter(branchId?: string): string {
    return branchId ? 'AND s.branch_id = $4' : '';
  }

  private branchParams(tenantId: string, branchId?: string): string[] {
    return branchId ? [tenantId, branchId] : [tenantId];
  }

  async buildClassesSummary(
    period: StatisticsPeriod,
    tenantId: string,
    branchId?: string,
  ) {
    const [row] = await this.dataSource.query(
      `
        WITH per_class AS (
          SELECT
            c.id,
            c.available_classes,
            COUNT(uc.id) FILTER (WHERE uc.status <> 'X')::int AS booked,
            COUNT(uc.id) FILTER (WHERE uc.status = 'C')::int AS completed,
            COUNT(uc.id) FILTER (WHERE ca.status = 'ATTENDED')::int AS attended,
            COUNT(uc.id) FILTER (WHERE ca.status = 'NO_SHOW')::int AS no_show,
            COUNT(uc.id) FILTER (WHERE uc.status = 'X')::int AS cancelled
          FROM classes c
          JOIN schedules s ON s.id = c.schedule_id AND s.deleted_at IS NULL
          JOIN branches b ON b.id = s.branch_id AND b.tenant_id = $3
          LEFT JOIN users_classes uc ON uc.class_id = c.id AND uc.deleted_at IS NULL
          LEFT JOIN class_attendances ca ON ca.users_class_id = uc.id
          WHERE c.class_date BETWEEN $1::date AND $2::date
            AND c.deleted_at IS NULL
            ${this.branchFilter(branchId)}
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
      [period.from, period.to, ...this.branchParams(tenantId, branchId)],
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

  async classesSummary(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    return this.response('Resumen de clases.', {
      period,
      ...(await this.buildClassesSummary(period, tenantId, query.branchId)),
      dataQuality: 'recorded-events',
      definition:
        'Asistencia y no-show provienen exclusivamente del marcado explícito; una reserva completada se informa aparte y no implica asistencia.',
    });
  }

  async classesTimeseries(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    const rows = await this.dataSource.query(
      `
        SELECT
          date_trunc('${period.granularity}', c.class_date::timestamp)::date AS period,
          COUNT(DISTINCT c.id)::int AS classes,
          COUNT(uc.id) FILTER (WHERE uc.status <> 'X')::int AS bookings,
          COUNT(uc.id) FILTER (WHERE ca.status = 'ATTENDED')::int AS attended,
          COUNT(uc.id) FILTER (WHERE ca.status = 'NO_SHOW')::int AS "noShow",
          COUNT(uc.id) FILTER (WHERE uc.status = 'X')::int AS cancelled
        FROM classes c
        JOIN schedules s ON s.id = c.schedule_id AND s.deleted_at IS NULL
        JOIN branches b ON b.id = s.branch_id AND b.tenant_id = $3
        LEFT JOIN users_classes uc ON uc.class_id = c.id AND uc.deleted_at IS NULL
        LEFT JOIN class_attendances ca ON ca.users_class_id = uc.id
        WHERE c.class_date BETWEEN $1::date AND $2::date
          AND c.deleted_at IS NULL
          ${this.branchFilter(query.branchId)}
        GROUP BY 1
        ORDER BY 1
      `,
      [period.from, period.to, ...this.branchParams(tenantId, query.branchId)],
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

  async buildClassesRanking(
    period: StatisticsPeriod,
    tenantId: string,
    branchId?: string,
    limit = 20,
  ) {
    const params = [
      period.from,
      period.to,
      ...this.branchParams(tenantId, branchId),
    ];
    const limitPlaceholder = `$${params.length + 1}`;
    params.push(String(limit));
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
          COUNT(uc.id) FILTER (WHERE ca.status = 'ATTENDED')::int AS attended,
          COUNT(uc.id) FILTER (WHERE ca.status = 'NO_SHOW')::int AS "noShow",
          COUNT(uc.id) FILTER (WHERE uc.status = 'X')::int AS cancelled,
          (c.available_classes + COUNT(uc.id) FILTER (WHERE uc.status <> 'X'))::int AS "calculatedCapacity",
          COALESCE(
            COUNT(uc.id) FILTER (WHERE uc.status <> 'X')::numeric /
            NULLIF(c.available_classes + COUNT(uc.id) FILTER (WHERE uc.status <> 'X'), 0) * 100,
            0
          ) AS occupancy
        FROM classes c
        JOIN schedules s ON s.id = c.schedule_id AND s.deleted_at IS NULL
        JOIN branches b ON b.id = s.branch_id AND b.tenant_id = $3
        LEFT JOIN users_classes uc ON uc.class_id = c.id AND uc.deleted_at IS NULL
        LEFT JOIN class_attendances ca ON ca.users_class_id = uc.id
        WHERE c.class_date BETWEEN $1::date AND $2::date
          AND c.deleted_at IS NULL
          ${this.branchFilter(branchId)}
        GROUP BY c.id, c.class_date, c.available_classes,
                 s.start_hour, s.end_hour, s.day_category
        ORDER BY attended DESC, "completedReservations" DESC, booked DESC,
                 occupancy DESC, c.class_date DESC
        LIMIT ${limitPlaceholder}
      `,
      params,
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

  async classesRanking(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    return this.response('Ranking de clases por demanda.', {
      period,
      classes: await this.buildClassesRanking(period, tenantId, query.branchId),
      dataQuality: 'recorded-events',
    });
  }

  async classesOccupancy(query: StatisticsQueryDto, tenantId: string) {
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
          JOIN schedules s ON s.id = c.schedule_id AND s.deleted_at IS NULL
          JOIN branches b ON b.id = s.branch_id AND b.tenant_id = $3
          LEFT JOIN users_classes uc ON uc.class_id = c.id AND uc.deleted_at IS NULL
          WHERE c.class_date BETWEEN $1::date AND $2::date
            AND c.deleted_at IS NULL
            ${this.branchFilter(query.branchId)}
          GROUP BY c.id, c.schedule_id, c.available_classes
        )
        SELECT
          s.id AS "scheduleId",
          s.branch_id AS "branchId",
          et.code AS "exerciseTypeCode",
          et.name AS "exerciseTypeName",
          et.color AS "exerciseTypeColor",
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
        JOIN exercise_types et ON et.id = s.exercise_type_id
        JOIN per_class pc ON pc.schedule_id = s.id
        GROUP BY s.id, s.branch_id, et.code, et.name, et.color,
                 s.day_category, s.start_hour, s.end_hour
        ORDER BY
          CASE s.day_category WHEN 'W' THEN 1 WHEN 'S' THEN 2 ELSE 3 END,
          s.start_hour, s.end_hour
      `,
      [period.from, period.to, ...this.branchParams(tenantId, query.branchId)],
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
        'La capacidad se calcula con cupos disponibles más reservas vigentes. W corresponde a lunes-viernes, S a sábados y H a feriados; los horarios provienen de schedules. Cada horario pertenece a un tipo de ejercicio (exerciseTypeCode) y a una sucursal (branchId).',
    });
  }
}
