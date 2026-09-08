export type AdminStatisticsGranularity = "day" | "week" | "month" | "year";
export type AdminStatisticsDomain = "sales" | "plans" | "classes" | "clients";

export interface StatisticsQuery {
  granularity: AdminStatisticsGranularity;
  from?: string;
  to?: string;
  compare?: boolean;
  domain?: AdminStatisticsDomain;
}

export interface StatisticsPeriod {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  granularity: AdminStatisticsGranularity;
  timezone: string;
  compare: boolean;
}

export interface StatisticsComparisonValue {
  previous: number;
  absolute: number;
  percentage: number | null;
}

export interface SalesSummary {
  totalRevenue: number;
  totalSales: number;
  /** Alias contractual conservado para clientes anteriores. */
  estimatedRevenue: number;
  confirmedRevenue: number;
  pendingRevenue: number;
  /** Alias contractual conservado para clientes anteriores. */
  estimatedSales: number;
  confirmedSales: number;
  averageTicket: number;
  confirmedAverageTicket: number;
  confirmationRate: number;
  pendingSales: number;
  pendingAmount: number;
  averagePendingHours: number;
  comparison: {
    revenue: StatisticsComparisonValue;
    sales: StatisticsComparisonValue;
    confirmedRevenue: StatisticsComparisonValue;
    confirmedSales: StatisticsComparisonValue;
  } | null;
}

export interface SalesSeriesPoint {
  period: string;
  sales: number;
  revenue: number;
  totalSales: number;
  totalRevenue: number;
  estimatedSales: number;
  confirmedSales: number;
  pendingSales: number;
  estimatedRevenue: number;
  confirmedRevenue: number;
  pendingRevenue: number;
  cumulativeTotalSales: number;
  cumulativeConfirmedSales: number;
  cumulativePendingSales: number;
  cumulativeTotalRevenue: number;
  cumulativeConfirmedRevenue: number;
  cumulativePendingRevenue: number;
}

export interface PlanSalesStatistics {
  planId: string;
  planName: string;
  sales: number;
  revenue: number;
  totalSales: number;
  totalRevenue: number;
  estimatedSales: number;
  confirmedSales: number;
  pendingSales: number;
  estimatedRevenue: number;
  confirmedRevenue: number;
  pendingRevenue: number;
  averageTicket: number;
  share: number;
}

export interface ClassRankingStatistics {
  classId: string;
  date: string;
  startHour: string;
  endHour: string;
  dayCategory: string;
  booked: number;
  completedReservations: number;
  attended: number;
  noShow: number;
  cancelled: number;
  calculatedCapacity: number;
  occupancy: number;
}

export interface ScheduleOccupancyStatistics {
  scheduleId: string;
  dayCategory: "W" | "S" | "H";
  startHour: string;
  endHour: string;
  classes: number;
  booked: number;
  capacity: number;
  occupancy: number;
}

export interface ClientRankingStatistics {
  userId: string;
  name: string;
  lastname: string;
  rank: number;
  purchases: number;
  revenue: number;
  bookings: number;
  completedReservations: number;
  attended: number;
  cancelled: number;
  cancellationRate: number;
  lastPurchase: string | null;
  lastClass: string | null;
}

export interface AdminStatisticsOverview {
  period: StatisticsPeriod;
  sales: SalesSummary;
  memberships: {
    created: number;
    estimated: number;
    confirmed: number;
    active: number;
    pending: number;
    completed: number;
    consumedClasses: number;
  };
  classes: {
    classes: number;
    bookings: number;
    completedReservations: number;
    attended: number;
    noShow: number;
    cancelled: number;
    calculatedCapacity: number;
    occupancy: number;
    cancellationRate: number;
    fullClasses: number;
    emptyClasses: number;
  };
  clients: {
    totalUsers: number;
    totalClients: number;
    newClients: number;
    buyingClients: number;
    clientsWithNutrition: number;
    nutritionAdoption: number;
    profilePhotoCompletion: number;
  };
  topPlans: PlanSalesStatistics[];
  topClasses: ClassRankingStatistics[];
  loyalClients: ClientRankingStatistics[];
  salesSeries: SalesSeriesPoint[];
  dataQuality: {
    level: "exact";
    definition: string;
  };
}

export interface AdminStatisticsSalesSummary extends SalesSummary {
  period: StatisticsPeriod;
  dataQuality: string;
}

export interface SalesByPlanStatistics {
  period: StatisticsPeriod;
  plans: PlanSalesStatistics[];
  dataQuality: string;
}

export interface SalesTimeseriesStatistics {
  period: StatisticsPeriod;
  series: SalesSeriesPoint[];
  dataQuality: string;
}

export interface MembershipRenewalStatistics {
  period: StatisticsPeriod;
  renewals: number;
  renewedClients: number;
  averageDaysBetweenPurchases: number;
  dataQuality: string;
}

export interface ClassesRankingStatistics {
  period: StatisticsPeriod;
  classes: ClassRankingStatistics[];
  dataQuality: string;
}

export interface ClassesOccupancyStatistics {
  period: StatisticsPeriod;
  schedules: ScheduleOccupancyStatistics[];
  weekdaySchedules: ScheduleOccupancyStatistics[];
  saturdaySchedules: ScheduleOccupancyStatistics[];
  holidaySchedules: ScheduleOccupancyStatistics[];
  dataQuality: string;
  definition: string;
}

export interface ClientsRankingStatistics {
  period: StatisticsPeriod;
  clients: ClientRankingStatistics[];
  order: string;
  dataQuality: string;
}

export interface ClientsRetentionStatistics {
  period: StatisticsPeriod;
  clients: number;
  renewed: number;
  renewalRate: number;
  retained30: number;
  retained60: number;
  retained90: number;
  dataQuality: string;
}

export interface ClientPurchaseSegment {
  segment: string;
  clients: number;
  sales: number;
  revenue: number;
}

export interface ClientsSegmentsStatistics {
  period: StatisticsPeriod;
  segments: ClientPurchaseSegment[];
  dataQuality: string;
}

export interface AdminStatisticsDetail {
  byPlan?: SalesByPlanStatistics;
  timeseries?: SalesTimeseriesStatistics;
  renewals?: MembershipRenewalStatistics;
  ranking?: ClassesRankingStatistics | ClientsRankingStatistics;
  occupancy?: ClassesOccupancyStatistics;
  retention?: ClientsRetentionStatistics;
  segments?: ClientsSegmentsStatistics;
}

export interface StatisticsExport {
  period: StatisticsPeriod;
  domain: AdminStatisticsDomain;
  columns: string[];
  rows: Array<Record<string, unknown>>;
}
