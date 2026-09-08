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
export class MembershipStatisticsService extends StatisticsServiceBase {
  constructor(@InjectDataSource() dataSource: DataSource) {
    super(dataSource);
  }

  async buildMembershipsSummary(period: StatisticsPeriod) {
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
}
