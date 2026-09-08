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
export class OperationsStatisticsService extends StatisticsServiceBase {
  constructor(@InjectDataSource() dataSource: DataSource) {
    super(dataSource);
  }

  async buildOperationsAlerts(period: StatisticsPeriod) {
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
          (SELECT COUNT(*) FROM users_plans up
            JOIN (
              SELECT users_plan_id, SUM(scheduled_classes) AS consumed, SUM(allocated_classes) AS allocated
              FROM users_plan_type_consumption GROUP BY users_plan_id
            ) c ON c.users_plan_id = up.id
            WHERE c.consumed > c.allocated)::int AS "overconsumedPlans"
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
        (SELECT COUNT(*) FROM users_plans up
          JOIN (
            SELECT users_plan_id, SUM(scheduled_classes) AS consumed, SUM(allocated_classes) AS allocated
            FROM users_plan_type_consumption GROUP BY users_plan_id
          ) c ON c.users_plan_id = up.id
          WHERE c.consumed > c.allocated)::int AS "overconsumedPlans",
        (SELECT COUNT(*) FROM classes WHERE available_classes < 0)::int AS "negativeAvailability",
        -- payment_photo solo es obligatorio para origin='PAID'; un plan
        -- COMPLIMENTARY sin comprobante es esperado, no un problema de datos.
        (SELECT COUNT(*) FROM users_plans
          WHERE origin = 'PAID' AND (payment_photo IS NULL OR payment_photo = ''))::int AS "missingPaymentProof",
        (SELECT COUNT(*) FROM (
          SELECT user_id FROM users_plans WHERE status = 'I' GROUP BY user_id HAVING COUNT(*) > 1
        ) duplicated)::int AS "usersWithMultiplePending",
        (SELECT COUNT(*) FROM users u
          WHERE EXISTS (
            SELECT 1 FROM user_tenant_roles utr
            JOIN roles r ON r.id = utr.role_id
            WHERE utr.user_id = u.id AND utr.deleted_at IS NULL AND r.code = 'client'
          )
          AND (u.email IS NULL OR u.dni_number IS NULL))::int AS "incompleteIdentity"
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
      this.dataSource.query(`
        SELECT p.id, p.name, p.base_price AS "basePrice",
               COALESCE(SUM(pta.classes_count), 0) AS "classesCount"
        FROM plans p
        LEFT JOIN plan_type_allocations pta ON pta.plan_id = p.id
        GROUP BY p.id, p.name, p.base_price
        ORDER BY p.name
      `),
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
}
