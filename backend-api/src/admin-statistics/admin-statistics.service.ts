import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  StatisticsExportDomain,
  StatisticsExportQueryDto,
  StatisticsQueryDto,
} from './dto/statistics-query.dto';
import { ClassStatisticsService } from './services/class-statistics.service';
import { ClientStatisticsService } from './services/client-statistics.service';
import { MembershipStatisticsService } from './services/membership-statistics.service';
import { OperationsStatisticsService } from './services/operations-statistics.service';
import { SalesStatisticsService } from './services/sales-statistics.service';
import { StatisticsRow } from './services/statistics-service.base';
import {
  resolveStatisticsPeriod,
  StatisticsPeriod,
} from './utils/statistics-period';

@Injectable()
export class AdminStatisticsService {
  constructor(
    private readonly sales: SalesStatisticsService,
    private readonly memberships: MembershipStatisticsService,
    private readonly classes: ClassStatisticsService,
    private readonly clients: ClientStatisticsService,
    private readonly operations: OperationsStatisticsService,
  ) {}

  private response<T>(message: string, data: T): StandardResponse<T> {
    return new StandardResponse(true, message, data, 200);
  }

  private period(query: StatisticsQueryDto): StatisticsPeriod {
    return resolveStatisticsPeriod(query);
  }

  async overview(query: StatisticsQueryDto, tenantId: string) {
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
      this.sales.buildSalesSummary(period, tenantId),
      this.memberships.buildMembershipsSummary(period, tenantId),
      this.classes.buildClassesSummary(period, tenantId),
      this.clients.buildClientsSummary(period, tenantId),
      this.sales.buildSalesByPlan(period, tenantId),
      this.classes.buildClassesRanking(period, tenantId, undefined, 5),
      this.clients.buildClientsRanking(period, tenantId, 5),
      this.sales.buildSalesTimeseries(period, tenantId),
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
          'Los totales incluyen todas las contrataciones del periodo, excluyendo planes regalados (origin distinto de PAID). Las confirmadas incluyen estados A y C; I permanece por confirmar. El ingreso usa el precio del plan asociado.',
      },
    });
  }

  salesSummary(query: StatisticsQueryDto, tenantId: string) {
    return this.sales.salesSummary(query, tenantId);
  }

  salesTimeseries(query: StatisticsQueryDto, tenantId: string) {
    return this.sales.salesTimeseries(query, tenantId);
  }

  salesByPlan(query: StatisticsQueryDto, tenantId: string) {
    return this.sales.salesByPlan(query, tenantId);
  }

  membershipsSummary(query: StatisticsQueryDto, tenantId: string) {
    return this.memberships.membershipsSummary(query, tenantId);
  }

  membershipsUtilization(query: StatisticsQueryDto, tenantId: string) {
    return this.memberships.membershipsUtilization(query, tenantId);
  }

  membershipsRenewals(query: StatisticsQueryDto, tenantId: string) {
    return this.memberships.membershipsRenewals(query, tenantId);
  }

  classesSummary(query: StatisticsQueryDto, tenantId: string) {
    return this.classes.classesSummary(query, tenantId);
  }

  classesTimeseries(query: StatisticsQueryDto, tenantId: string) {
    return this.classes.classesTimeseries(query, tenantId);
  }

  classesRanking(query: StatisticsQueryDto, tenantId: string) {
    return this.classes.classesRanking(query, tenantId);
  }

  classesOccupancy(query: StatisticsQueryDto, tenantId: string) {
    return this.classes.classesOccupancy(query, tenantId);
  }

  clientsSummary(query: StatisticsQueryDto, tenantId: string) {
    return this.clients.clientsSummary(query, tenantId);
  }

  clientsRanking(query: StatisticsQueryDto, tenantId: string) {
    return this.clients.clientsRanking(query, tenantId);
  }

  clientsRetention(query: StatisticsQueryDto, tenantId: string) {
    return this.clients.clientsRetention(query, tenantId);
  }

  clientsCohorts(query: StatisticsQueryDto, tenantId: string) {
    return this.clients.clientsCohorts(query, tenantId);
  }

  clientsSegments(query: StatisticsQueryDto, tenantId: string) {
    return this.clients.clientsSegments(query, tenantId);
  }

  operationsAlerts(query: StatisticsQueryDto, tenantId: string) {
    return this.operations.operationsAlerts(query, tenantId);
  }

  dataQuality(query: StatisticsQueryDto, tenantId: string) {
    return this.operations.dataQuality(query, tenantId);
  }

  options(tenantId: string) {
    return this.operations.options(tenantId);
  }

  async export(query: StatisticsExportQueryDto, tenantId: string) {
    const period = this.period(query);
    let rows: StatisticsRow[] = [];
    if (
      query.domain === StatisticsExportDomain.SALES ||
      query.domain === StatisticsExportDomain.PLANS
    ) {
      rows = await this.sales.buildSalesByPlan(period, tenantId);
    } else if (query.domain === StatisticsExportDomain.CLASSES) {
      rows = await this.classes.buildClassesRanking(
        period,
        tenantId,
        query.branchId,
        1000,
      );
    } else if (query.domain === StatisticsExportDomain.CLIENTS) {
      rows = await this.clients.buildClientsRanking(period, tenantId, 1000);
    }

    return this.response('Datos preparados para exportación.', {
      period,
      domain: query.domain,
      columns: rows.length ? Object.keys(rows[0]) : [],
      rows,
    });
  }
}
