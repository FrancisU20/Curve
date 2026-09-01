import { api } from "./api";
import type {
  AdminStatisticsOverview,
  AdminStatisticsSalesSummary,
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
  salesByPlan: (query: StatisticsQuery): Promise<any> =>
    get("sales/by-plan", query),
  salesTimeseries: (query: StatisticsQuery): Promise<any> =>
    get("sales/timeseries", query),
  membershipsUtilization: (query: StatisticsQuery): Promise<any> =>
    get("memberships/utilization", query),
  membershipsRenewals: (query: StatisticsQuery): Promise<any> =>
    get("memberships/renewals", query),
  classesRanking: (query: StatisticsQuery): Promise<any> =>
    get("classes/ranking", query),
  classesOccupancy: (query: StatisticsQuery): Promise<any> =>
    get("classes/occupancy", query),
  clientsRanking: (query: StatisticsQuery): Promise<any> =>
    get("clients/ranking", query),
  clientsRetention: (query: StatisticsQuery): Promise<any> =>
    get("clients/retention", query),
  clientsCohorts: (query: StatisticsQuery): Promise<any> =>
    get("clients/cohorts", query),
  clientsSegments: (query: StatisticsQuery): Promise<any> =>
    get("clients/segments", query),
  operationsAlerts: (query: StatisticsQuery): Promise<any> =>
    get("operations/alerts", query),
  dataQuality: (query: StatisticsQuery): Promise<any> =>
    get("data-quality", query),
  exportData: (
    domain: "sales" | "plans" | "classes" | "clients",
    query: StatisticsQuery,
  ): Promise<{
    columns: string[];
    rows: Array<Record<string, unknown>>;
  }> => get("export", { ...query, domain }),
};
