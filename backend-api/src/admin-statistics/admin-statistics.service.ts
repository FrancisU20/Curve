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
      this.sales.buildSalesSummary(period),
      this.memberships.buildMembershipsSummary(period),
      this.classes.buildClassesSummary(period),
      this.clients.buildClientsSummary(period),
      this.sales.buildSalesByPlan(period),
      this.classes.buildClassesRanking(period, 5),
      this.clients.buildClientsRanking(period, 5),
      this.sales.buildSalesTimeseries(period),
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

  salesSummary(query: StatisticsQueryDto) {
    return this.sales.salesSummary(query);
  }

  salesTimeseries(query: StatisticsQueryDto) {
    return this.sales.salesTimeseries(query);
  }

  salesByPlan(query: StatisticsQueryDto) {
    return this.sales.salesByPlan(query);
  }

  membershipsSummary(query: StatisticsQueryDto) {
    return this.memberships.membershipsSummary(query);
  }

  membershipsUtilization(query: StatisticsQueryDto) {
    return this.memberships.membershipsUtilization(query);
  }

  membershipsRenewals(query: StatisticsQueryDto) {
    return this.memberships.membershipsRenewals(query);
  }

  classesSummary(query: StatisticsQueryDto) {
    return this.classes.classesSummary(query);
  }

  classesTimeseries(query: StatisticsQueryDto) {
    return this.classes.classesTimeseries(query);
  }

  classesRanking(query: StatisticsQueryDto) {
    return this.classes.classesRanking(query);
  }

  classesOccupancy(query: StatisticsQueryDto) {
    return this.classes.classesOccupancy(query);
  }

  clientsSummary(query: StatisticsQueryDto) {
    return this.clients.clientsSummary(query);
  }

  clientsRanking(query: StatisticsQueryDto) {
    return this.clients.clientsRanking(query);
  }

  clientsRetention(query: StatisticsQueryDto) {
    return this.clients.clientsRetention(query);
  }

  clientsCohorts(query: StatisticsQueryDto) {
    return this.clients.clientsCohorts(query);
  }

  clientsSegments(query: StatisticsQueryDto) {
    return this.clients.clientsSegments(query);
  }

  operationsAlerts(query: StatisticsQueryDto) {
    return this.operations.operationsAlerts(query);
  }

  dataQuality(query: StatisticsQueryDto) {
    return this.operations.dataQuality(query);
  }

  options() {
    return this.operations.options();
  }

  async export(query: StatisticsExportQueryDto) {
    const period = this.period(query);
    let rows: StatisticsRow[] = [];
    if (
      query.domain === StatisticsExportDomain.SALES ||
      query.domain === StatisticsExportDomain.PLANS
    ) {
      rows = await this.sales.buildSalesByPlan(period);
    } else if (query.domain === StatisticsExportDomain.CLASSES) {
      rows = await this.classes.buildClassesRanking(period, 1000);
    } else if (query.domain === StatisticsExportDomain.CLIENTS) {
      rows = await this.clients.buildClientsRanking(period, 1000);
    }

    return this.response('Datos preparados para exportación.', {
      period,
      domain: query.domain,
      columns: rows.length ? Object.keys(rows[0]) : [],
      rows,
    });
  }
}
