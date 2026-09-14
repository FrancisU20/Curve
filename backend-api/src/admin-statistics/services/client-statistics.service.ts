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

@Injectable()
export class ClientStatisticsService extends StatisticsServiceBase {
  constructor(@InjectDataSource() dataSource: DataSource) {
    super(dataSource);
  }

  async buildClientsSummary(period: StatisticsPeriod, tenantId: string) {
    const [row] = await this.dataSource.query(
      `
        WITH first_purchases AS (
          SELECT user_id, MIN(created_at) AS first_purchase
          FROM users_plans
          WHERE tenant_id = $3 AND deleted_at IS NULL
          GROUP BY user_id
        ), known_users AS (
          -- users es identidad global (compartida entre tenants); "todos
          -- los usuarios" para este tablero son quienes tienen alguna
          -- relación real con ESTE tenant: una compra o un rol asignado.
          SELECT user_id AS id FROM users_plans
            WHERE tenant_id = $3 AND deleted_at IS NULL
          UNION
          SELECT user_id AS id FROM user_tenant_roles
            WHERE tenant_id = $3 AND deleted_at IS NULL
        )
        SELECT
          (SELECT COUNT(*) FROM known_users)::int AS "totalUsers",
          (SELECT COUNT(*) FROM first_purchases
            WHERE (first_purchase AT TIME ZONE '${STATISTICS_TIMEZONE}')::date <= $2::date
          )::int AS "totalClients",
          (SELECT COUNT(*) FROM first_purchases
            WHERE (first_purchase AT TIME ZONE '${STATISTICS_TIMEZONE}')::date
                  BETWEEN $1::date AND $2::date
          )::int AS "newClients",
          (SELECT COUNT(DISTINCT user_id) FROM users_plans
            WHERE (created_at AT TIME ZONE '${STATISTICS_TIMEZONE}')::date
                  BETWEEN $1::date AND $2::date
              AND tenant_id = $3 AND deleted_at IS NULL
          )::int AS "buyingClients",
          (SELECT COUNT(DISTINCT ns.user_id)
            FROM users_nutritional_sheets ns
            JOIN first_purchases fp ON fp.user_id = ns.user_id
            WHERE ns.tenant_id = $3
              AND (fp.first_purchase AT TIME ZONE '${STATISTICS_TIMEZONE}')::date <= $2::date
          )::int AS "clientsWithNutrition",
          (SELECT COUNT(*) FROM users u
            JOIN first_purchases fp ON fp.user_id = u.id
            WHERE (fp.first_purchase AT TIME ZONE '${STATISTICS_TIMEZONE}')::date <= $2::date
              AND u.photo IS NOT NULL AND u.photo <> ''
          )::int AS "clientsWithPhoto"
      `,
      [period.from, period.to, tenantId],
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

  async clientsSummary(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    return this.response('Resumen de clientas.', {
      period,
      ...(await this.buildClientsSummary(period, tenantId)),
      dataQuality: 'first-users-plan-created-at',
    });
  }

  async buildClientsRanking(
    period: StatisticsPeriod,
    tenantId: string,
    limit = 20,
  ) {
    const rows = await this.dataSource.query(
      `
        WITH sales AS (
          SELECT up.user_id,
                 COUNT(*)::int AS purchases,
                 COALESCE(SUM(p.base_price) FILTER (WHERE up.origin = 'PAID'), 0) AS revenue,
                 MAX(up.created_at) AS last_purchase
          FROM users_plans up
          JOIN plans p ON p.id = up.plan_id
          WHERE (up.created_at AT TIME ZONE '${STATISTICS_TIMEZONE}')::date
                BETWEEN $1::date AND $2::date
            AND up.tenant_id = $3 AND up.deleted_at IS NULL
          GROUP BY up.user_id
        ), activity AS (
          SELECT uc.user_id,
                 COUNT(*) FILTER (WHERE uc.status <> 'X')::int AS bookings,
                 COUNT(*) FILTER (WHERE uc.status = 'C')::int AS completed,
                 COUNT(*) FILTER (WHERE ca.status = 'ATTENDED')::int AS attended,
                 COUNT(*) FILTER (WHERE uc.status = 'X')::int AS cancelled,
                 MAX(c.class_date) FILTER (WHERE uc.status <> 'X') AS last_class
          FROM users_classes uc
          JOIN classes c ON c.id = uc.class_id AND c.deleted_at IS NULL
          JOIN schedules s ON s.id = c.schedule_id AND s.deleted_at IS NULL
          JOIN branches b ON b.id = s.branch_id AND b.tenant_id = $3
          LEFT JOIN class_attendances ca ON ca.users_class_id = uc.id
          WHERE c.class_date BETWEEN $1::date AND $2::date
            AND uc.deleted_at IS NULL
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
        WHERE EXISTS (
          SELECT 1 FROM users_plans up
          WHERE up.user_id = u.id AND up.tenant_id = $3 AND up.deleted_at IS NULL
        )
          AND (s.user_id IS NOT NULL OR a.user_id IS NOT NULL)
        ORDER BY attended DESC, bookings DESC, purchases DESC, revenue DESC, cancelled ASC
        LIMIT $4
      `,
      [period.from, period.to, tenantId, limit],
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

  async clientsRanking(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    return this.response('Ranking de clientas por actividad registrada.', {
      period,
      clients: await this.buildClientsRanking(period, tenantId),
      order:
        'Asistencias marcadas, reservas, compras, ingresos y menor cantidad de cancelaciones.',
      dataQuality: 'recorded-purchases-and-activity',
    });
  }

  async clientsRetention(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    const [row] = await this.dataSource.query(
      `
        WITH ordered AS (
          SELECT user_id, created_at AS purchased_at,
                 ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at, id) AS purchase_number,
                 MIN(created_at) OVER (PARTITION BY user_id) AS first_purchase
          FROM users_plans
          WHERE tenant_id = $3 AND deleted_at IS NULL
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
        WHERE (first_purchase AT TIME ZONE '${STATISTICS_TIMEZONE}')::date
              BETWEEN $1::date AND $2::date
      `,
      [period.from, period.to, tenantId],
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

  async clientsCohorts(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    const rows = await this.dataSource.query(
      `
        WITH sales AS (
          SELECT user_id,
                 date_trunc('month', created_at AT TIME ZONE '${STATISTICS_TIMEZONE}')::date AS sale_month,
                 MIN(date_trunc('month', created_at AT TIME ZONE '${STATISTICS_TIMEZONE}')::date)
                   OVER (PARTITION BY user_id) AS cohort_month
          FROM users_plans
          WHERE tenant_id = $3 AND deleted_at IS NULL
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
      [period.from, period.to, tenantId],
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

  async clientsSegments(query: StatisticsQueryDto, tenantId: string) {
    const period = this.period(query);
    const rows = await this.dataSource.query(
      `
        WITH client_sales AS (
          SELECT up.user_id AS id,
                 COUNT(up.id)::int AS frequency,
                 COALESCE(SUM(p.base_price) FILTER (WHERE up.origin = 'PAID'), 0) AS monetary
          FROM users_plans up
          JOIN plans p ON p.id = up.plan_id
          WHERE (up.created_at AT TIME ZONE '${STATISTICS_TIMEZONE}')::date
                BETWEEN $1::date AND $2::date
            AND up.tenant_id = $3 AND up.deleted_at IS NULL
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
      [period.from, period.to, tenantId],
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
}
