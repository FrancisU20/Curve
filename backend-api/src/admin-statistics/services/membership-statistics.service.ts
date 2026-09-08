import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { StatisticsQueryDto } from '../dto/statistics-query.dto';
import {
  StatisticsPeriod,
  STATISTICS_TIMEZONE,
} from '../utils/statistics-period';
import {
  StatisticsRow as Row,
  StatisticsServiceBase,
} from './statistics-service.base';

// A diferencia de sales-statistics, este módulo no filtra por origin: una
// membresía regalada (COMPLIMENTARY) es actividad operativa real (consume
// clases igual que cualquier otra) — solo se excluye de estadísticas de
// pago, no de aquí.
@Injectable()
export class MembershipStatisticsService extends StatisticsServiceBase {
  constructor(@InjectDataSource() dataSource: DataSource) {
    super(dataSource);
  }

  async buildMembershipsSummary(period: StatisticsPeriod, tenantId: string) {
    const [created] = await this.dataSource.query(
      `
        SELECT
          COUNT(*)::int AS created,
          COUNT(*)::int AS estimated,
          COUNT(*) FILTER (WHERE status IN ('A', 'C'))::int AS confirmed,
          COUNT(*) FILTER (WHERE status = 'A')::int AS active,
          COUNT(*) FILTER (WHERE status = 'I')::int AS pending,
          COUNT(*) FILTER (WHERE status = 'C')::int AS completed,
          COALESCE((
            SELECT SUM(c.scheduled_classes)
            FROM users_plan_type_consumption c
            JOIN users_plans inner_up ON inner_up.id = c.users_plan_id
            WHERE (inner_up.created_at AT TIME ZONE '${STATISTICS_TIMEZONE}')::date
                  BETWEEN $1::date AND $2::date
              AND inner_up.tenant_id = $3
              AND inner_up.deleted_at IS NULL
          ), 0)::int AS "consumedClasses"
        FROM users_plans
        WHERE (created_at AT TIME ZONE '${STATISTICS_TIMEZONE}')::date
              BETWEEN $1::date AND $2::date
          AND tenant_id = $3
          AND deleted_at IS NULL
      `,
      [period.from, period.to, tenantId],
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

  async membershipsSummary(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    return this.response('Resumen de membresías.', {
      period,
      ...(await this.buildMembershipsSummary(period, tenantId)),
      dataQuality: 'users-plans-created-in-period',
    });
  }

  async membershipsUtilization(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    // Cupos y consumo ya no viven en plans/users_plans (Slice 4/5): son
    // filas por tipo en plan_type_allocations / users_plan_type_consumption.
    // "contracted"/"consumed" agregan todos los tipos de cada compra como
    // una sola bolsa — correcto hoy porque cada plan solo tiene un tipo; en
    // cuanto existan planes mix esto debe segmentarse por tipo.
    const rows = await this.dataSource.query(
      `
        SELECT
          p.id AS "planId",
          p.name AS "planName",
          COUNT(up.id)::int AS memberships,
          COALESCE(SUM(upc.consumed), 0)::int AS consumed,
          COALESCE(SUM(upc.allocated), 0)::int AS contracted,
          COALESCE(AVG(
            CASE WHEN upc.allocated > 0
              THEN upc.consumed::numeric / upc.allocated * 100
              ELSE 0 END
          ), 0) AS utilization,
          COUNT(*) FILTER (
            WHERE up.status = 'C' AND upc.consumed < upc.allocated
          )::int AS "completedWithUnusedCredits"
        FROM users_plans up
        JOIN plans p ON p.id = up.plan_id
        JOIN (
          SELECT users_plan_id,
                 SUM(scheduled_classes) AS consumed,
                 SUM(allocated_classes) AS allocated
          FROM users_plan_type_consumption
          GROUP BY users_plan_id
        ) upc ON upc.users_plan_id = up.id
        WHERE (up.created_at AT TIME ZONE '${STATISTICS_TIMEZONE}')::date
              BETWEEN $1::date AND $2::date
          AND up.status IN ('A', 'C')
          AND up.tenant_id = $3
          AND up.deleted_at IS NULL
        GROUP BY p.id, p.name
        ORDER BY utilization DESC, memberships DESC
      `,
      [period.from, period.to, tenantId],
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

  async membershipsRenewals(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    const [summary] = await this.dataSource.query(
      `
        WITH ordered AS (
          SELECT
            user_id,
            created_at AS purchased_at,
            LAG(created_at) OVER (PARTITION BY user_id ORDER BY created_at, id) AS previous_at
          FROM users_plans
          WHERE tenant_id = $3 AND deleted_at IS NULL
        )
        SELECT
          COUNT(*) FILTER (WHERE previous_at IS NOT NULL)::int AS renewals,
          COUNT(DISTINCT user_id) FILTER (WHERE previous_at IS NOT NULL)::int AS "renewedClients",
          COALESCE(AVG(EXTRACT(EPOCH FROM (purchased_at - previous_at)) / 86400)
            FILTER (WHERE previous_at IS NOT NULL), 0) AS "averageDaysBetweenPurchases"
        FROM ordered
        WHERE (purchased_at AT TIME ZONE '${STATISTICS_TIMEZONE}')::date
              BETWEEN $1::date AND $2::date
      `,
      [period.from, period.to, tenantId],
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
}
