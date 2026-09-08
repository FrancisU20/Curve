import { api } from "./api";
import type {
  AdminStatisticsDomain,
  AdminStatisticsOverview,
  AdminStatisticsSalesSummary,
  ClassesOccupancyStatistics,
  ClassesRankingStatistics,
  ClientsRankingStatistics,
  ClientsRetentionStatistics,
  ClientsSegmentsStatistics,
  MembershipRenewalStatistics,
  SalesByPlanStatistics,
  SalesTimeseriesStatistics,
  StatisticsExport,
  StatisticsQuery,
} from "@/types";

function params(query: StatisticsQuery) {
  return {
    granularity: query.granularity,
    from: query.from,
    to: query.to,
    compare: query.compare === false ? "false" : "true",
    domain: query.domain,
  };
}

async function get<T>(path: string, query: StatisticsQuery): Promise<T> {
  const response = await api.get(`/admin/statistics/${path}`, {
    params: params(query),
  });
  return (response.data.data ?? response.data) as T;
}

export const adminStatisticsService = {
  overview: (query: StatisticsQuery): Promise<AdminStatisticsOverview> =>
    get("overview", query),
  salesSummary: (
    query: StatisticsQuery,
  ): Promise<AdminStatisticsSalesSummary> => get("sales/summary", query),
  salesByPlan: (query: StatisticsQuery): Promise<SalesByPlanStatistics> =>
    get("sales/by-plan", query),
  salesTimeseries: (
    query: StatisticsQuery,
  ): Promise<SalesTimeseriesStatistics> =>
    get("sales/timeseries", query),
  membershipsRenewals: (
    query: StatisticsQuery,
  ): Promise<MembershipRenewalStatistics> =>
    get("memberships/renewals", query),
  classesRanking: (query: StatisticsQuery): Promise<ClassesRankingStatistics> =>
    get("classes/ranking", query),
  classesOccupancy: (
    query: StatisticsQuery,
  ): Promise<ClassesOccupancyStatistics> =>
    get("classes/occupancy", query),
  clientsRanking: (query: StatisticsQuery): Promise<ClientsRankingStatistics> =>
    get("clients/ranking", query),
  clientsRetention: (
    query: StatisticsQuery,
  ): Promise<ClientsRetentionStatistics> =>
    get("clients/retention", query),
  clientsSegments: (query: StatisticsQuery): Promise<ClientsSegmentsStatistics> =>
    get("clients/segments", query),
  exportData: (
    domain: AdminStatisticsDomain,
    query: StatisticsQuery,
  ): Promise<StatisticsExport> => get("export", { ...query, domain }),
};
