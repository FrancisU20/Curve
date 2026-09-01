import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { CustomText } from "@/components/common/CustomText";
import { DatePickerField } from "@/components/common/DatePickerField";
import { useSnackBar } from "@/components/common/CustomSnackBar";
import { adminStatisticsService } from "@/services/adminStatistics.service";
import { borderRadius, colors, rh, rw, useResponsive } from "@/theme";
import type {
  AdminStatisticsGranularity,
  AdminStatisticsOverview,
  StatisticsQuery,
} from "@/types";

type Section =
  "overview" | "sales" | "plans" | "classes" | "clients" | "alerts";

const PERIODS: Array<{ value: AdminStatisticsGranularity; label: string }> = [
  { value: "day", label: "Día" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mes" },
  { value: "year", label: "Año" },
];

const SECTIONS: Array<{ value: Section; label: string; icon: string }> = [
  { value: "overview", label: "Resumen", icon: "grid-outline" },
  { value: "sales", label: "Ventas", icon: "cash-outline" },
  { value: "plans", label: "Planes", icon: "card-outline" },
  { value: "classes", label: "Clases", icon: "calendar-outline" },
  { value: "clients", label: "Clientas", icon: "people-outline" },
  { value: "alerts", label: "Alertas", icon: "warning-outline" },
];

const ALERT_LABELS: Record<string, string> = {
  pendingOver24h: "Pendientes por más de 24 h",
  pendingOver72h: "Pendientes por más de 72 h",
  plansExpiring7d: "Planes que vencen en 7 días",
  activeExpired: "Planes activos ya vencidos",
  classesAlmostFull: "Clases próximas con 1 cupo o menos",
  upcomingEmptyClasses: "Clases próximas sin reservas",
  overconsumedPlans: "Planes con sobreconsumo",
};

const QUALITY_LABELS: Record<string, string> = {
  activeExpired: "Planes activos vencidos actualmente",
  overconsumedPlans: "Planes con sobreconsumo actualmente",
  negativeAvailability: "Clases con cupos negativos actualmente",
  missingPaymentProof: "Registros de planes sin comprobante",
  usersWithMultiplePending: "Clientas con varios planes pendientes actualmente",
  incompleteIdentity: "Clientas registradas con identidad incompleta",
};

function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addIsoDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return formatIsoDate(date);
}

function ecuadorToday(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Guayaquil",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function weekBounds(value: string): { from: string; to: string } {
  const date = new Date(`${value}T00:00:00.000Z`);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  const from = addIsoDays(value, -daysSinceMonday);
  return { from, to: addIsoDays(from, 6) };
}

function monthBounds(value: string): { from: string; to: string } {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const to = formatIsoDate(new Date(Date.UTC(year, month, 0)));
  return { from, to };
}

function yearBounds(value: string): { from: string; to: string } {
  const year = value.slice(0, 4);
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

function isoToPickerDate(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

const INITIAL_DAY = ecuadorToday();
const INITIAL_WEEK = weekBounds(INITIAL_DAY);

function csvCell(value: unknown): string {
  const text =
    value === null || value === undefined
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function money(value: number): string {
  return `$${Number(value ?? 0).toLocaleString("es-EC", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function shortDate(value: string): string {
  if (!value) return "—";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(
    "es-EC",
    {
      day: "2-digit",
      month: "short",
    },
  );
}

function Card({
  label,
  value,
  icon,
  color,
  comparison,
}: {
  label: string;
  value: string | number;
  icon: string;
  color: string;
  comparison?: number | null;
}) {
  return (
    <View style={[styles.kpiCard, { borderTopColor: color }]}>
      <View style={[styles.iconCircle, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon as any} size={rw(18)} color={color} />
      </View>
      <CustomText size="xl" weight="bold" color="black100">
        {value}
      </CustomText>
      <CustomText size="xs" color="grey100">
        {label}
      </CustomText>
      {comparison !== undefined && comparison !== null && (
        <View style={styles.comparisonRow}>
          <Ionicons
            name={comparison >= 0 ? "trending-up" : "trending-down"}
            size={rw(12)}
            color={comparison >= 0 ? colors.green200 : colors.red300}
          />
          <CustomText
            size="xs"
            style={{ color: comparison >= 0 ? colors.green200 : colors.red300 }}
          >
            {comparison >= 0 ? "+" : ""}
            {comparison}%
          </CustomText>
        </View>
      )}
    </View>
  );
}

function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <View style={styles.panelIcon}>
          <Ionicons name={icon as any} size={rw(15)} color={colors.brown200} />
        </View>
        <CustomText size="md" weight="bold" color="brown400">
          {title}
        </CustomText>
      </View>
      <View style={styles.divider} />
      <View style={styles.panelBody}>{children}</View>
    </View>
  );
}

function ProgressRow({
  title,
  subtitle,
  value,
  maximum,
  trailing,
  color = colors.brown200,
}: {
  title: string;
  subtitle?: string;
  value: number;
  maximum: number;
  trailing: string;
  color?: string;
}) {
  const width = maximum > 0 ? Math.min(100, (value / maximum) * 100) : 0;
  return (
    <View style={styles.progressRow}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <CustomText size="sm" weight="semibold" color="black100">
            {title}
          </CustomText>
          {!!subtitle && (
            <CustomText size="xs" color="grey100">
              {subtitle}
            </CustomText>
          )}
        </View>
        <CustomText size="sm" weight="bold" color="brown200">
          {trailing}
        </CustomText>
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${width}%` as any, backgroundColor: color },
          ]}
        />
      </View>
    </View>
  );
}

function MiniBars({
  series,
  revenueKey = "estimatedRevenue",
}: {
  series: AdminStatisticsOverview["salesSeries"];
  revenueKey?: "estimatedRevenue" | "confirmedRevenue";
}) {
  const value = (item: AdminStatisticsOverview["salesSeries"][number]) =>
    Number(item[revenueKey] ?? 0);
  const max = Math.max(1, ...series.map(value));
  if (!series.length) {
    return (
      <CustomText size="sm" color="grey100" align="center">
        Sin ventas en el periodo
      </CustomText>
    );
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.bars}
    >
      {series.map((item) => (
        <View key={item.period} style={styles.barItem}>
          <CustomText size="xs" weight="semibold" color="brown200">
            {money(value(item))}
          </CustomText>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                {
                  height: `${Math.max(6, (value(item) / max) * 100)}%` as any,
                },
              ]}
            />
          </View>
          <CustomText size="xs" color="grey100">
            {shortDate(item.period)}
          </CustomText>
        </View>
      ))}
    </ScrollView>
  );
}

function Empty() {
  return (
    <CustomText size="sm" color="grey100" align="center">
      Sin información para este periodo
    </CustomText>
  );
}

export default function AdminStatisticsPage() {
  const insets = useSafeAreaInsets();
  const { width } = useResponsive();
  const maxWidth = Math.min(width, 980);
  const [granularity, setGranularity] =
    useState<AdminStatisticsGranularity>("month");
  const [selectedDay, setSelectedDay] = useState(INITIAL_DAY);
  const [weekFrom, setWeekFrom] = useState(INITIAL_WEEK.from);
  const [weekTo, setWeekTo] = useState(INITIAL_WEEK.to);
  const [selectedMonth, setSelectedMonth] = useState(
    monthBounds(INITIAL_DAY).from,
  );
  const [selectedYear, setSelectedYear] = useState(
    yearBounds(INITIAL_DAY).from,
  );
  const [section, setSection] = useState<Section>("overview");
  const [exporting, setExporting] = useState(false);
  const { show } = useSnackBar();
  const selectedBounds = useMemo(() => {
    if (granularity === "day") {
      return { from: selectedDay, to: selectedDay };
    }
    if (granularity === "week") {
      return { from: weekFrom, to: weekTo };
    }
    if (granularity === "year") return yearBounds(selectedYear);
    return monthBounds(selectedMonth);
  }, [granularity, selectedDay, selectedMonth, selectedYear, weekFrom, weekTo]);
  const query: StatisticsQuery = useMemo(
    () => ({ granularity, ...selectedBounds, compare: true }),
    [granularity, selectedBounds],
  );

  const overviewQuery = useQuery({
    queryKey: [
      "adminStatisticsOverview",
      granularity,
      selectedBounds.from,
      selectedBounds.to,
    ],
    queryFn: () => adminStatisticsService.overview(query),
    staleTime: 60_000,
  });

  const detailQuery = useQuery({
    queryKey: [
      "adminStatisticsDetail",
      section,
      granularity,
      selectedBounds.from,
      selectedBounds.to,
    ],
    enabled: section !== "overview",
    queryFn: async () => {
      if (section === "sales") {
        const [byPlan, timeseries] = await Promise.all([
          adminStatisticsService.salesByPlan(query),
          adminStatisticsService.salesTimeseries(query),
        ]);
        return { byPlan, timeseries };
      }
      if (section === "plans") {
        const [utilization, renewals] = await Promise.all([
          adminStatisticsService.membershipsUtilization(query),
          adminStatisticsService.membershipsRenewals(query),
        ]);
        return { utilization, renewals };
      }
      if (section === "classes") {
        const [ranking, occupancy] = await Promise.all([
          adminStatisticsService.classesRanking(query),
          adminStatisticsService.classesOccupancy(query),
        ]);
        return { ranking, occupancy };
      }
      if (section === "clients") {
        const [ranking, retention, cohorts, segments] = await Promise.all([
          adminStatisticsService.clientsRanking(query),
          adminStatisticsService.clientsRetention(query),
          adminStatisticsService.clientsCohorts(query),
          adminStatisticsService.clientsSegments(query),
        ]);
        return { ranking, retention, cohorts, segments };
      }
      const [alerts, quality] = await Promise.all([
        adminStatisticsService.operationsAlerts(query),
        adminStatisticsService.dataQuality(query),
      ]);
      return { alerts, quality };
    },
    staleTime: 60_000,
  });

  const data = overviewQuery.data;
  const detail = detailQuery.data as any;
  const loading =
    overviewQuery.isLoading ||
    (section !== "overview" && detailQuery.isLoading);
  const error = overviewQuery.isError || detailQuery.isError;

  const retry = () => {
    overviewQuery.refetch();
    if (section !== "overview") detailQuery.refetch();
  };

  const exportDomain =
    section === "plans"
      ? "plans"
      : section === "classes"
        ? "classes"
        : section === "clients"
          ? "clients"
          : section === "alerts"
            ? null
            : "sales";

  const exportCsv = async () => {
    if (!exportDomain) return;
    setExporting(true);
    try {
      const result = await adminStatisticsService.exportData(
        exportDomain,
        query,
      );
      const csv = [
        result.columns.map(csvCell).join(","),
        ...result.rows.map((row) =>
          result.columns.map((column) => csvCell(row[column])).join(","),
        ),
      ].join("\n");
      const filename = `curve-${exportDomain}-${selectedBounds.from}-${selectedBounds.to}.csv`;

      if (Platform.OS === "web") {
        const url = URL.createObjectURL(
          new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ title: filename, message: csv });
      }
      show("Exportación preparada", "success");
    } catch (exportError) {
      show(
        exportError instanceof Error
          ? exportError.message
          : "No se pudo exportar la información",
        "error",
      );
    } finally {
      setExporting(false);
    }
  };

  const renderOverview = () => {
    if (!data) return null;
    const estimatedRevenueChange = data.sales.comparison?.revenue.percentage;
    const estimatedSalesChange = data.sales.comparison?.sales.percentage;
    const confirmedRevenueChange =
      data.sales.comparison?.confirmedRevenue.percentage;
    const confirmedSalesChange =
      data.sales.comparison?.confirmedSales.percentage;
    return (
      <>
        <View style={styles.kpiGrid}>
          <Card
            label="Ingresos estimados"
            value={money(data.sales.estimatedRevenue)}
            icon="cash-outline"
            color={colors.green200}
            comparison={estimatedRevenueChange}
          />
          <Card
            label="Ingresos confirmados"
            value={money(data.sales.confirmedRevenue)}
            icon="checkmark-circle-outline"
            color={colors.green200}
            comparison={confirmedRevenueChange}
          />
          <Card
            label="Ventas estimadas"
            value={data.sales.estimatedSales}
            icon="bag-check-outline"
            color={colors.blue200}
            comparison={estimatedSalesChange}
          />
          <Card
            label="Ventas confirmadas"
            value={data.sales.confirmedSales}
            icon="card-outline"
            color={colors.gold100}
            comparison={confirmedSalesChange}
          />
          <Card
            label="Ocupación"
            value={`${data.classes.occupancy}%`}
            icon="people-outline"
            color={colors.purple200}
          />
          <Card
            label="Nuevas clientas"
            value={data.clients.newClients}
            icon="person-add-outline"
            color={colors.brown200}
          />
          <Card
            label="Tasa de confirmación"
            value={`${data.sales.confirmationRate}%`}
            icon="time-outline"
            color={colors.orange300}
          />
        </View>

        <Panel title="Evolución de ingresos estimados" icon="analytics-outline">
          <MiniBars series={data.salesSeries} />
        </Panel>

        <View style={styles.columns}>
          <View style={styles.column}>
            <Panel title="Planes estimados y confirmados" icon="trophy-outline">
              {data.topPlans.length ? (
                data.topPlans.map((plan: any) => (
                  <ProgressRow
                    key={`${plan.planId}-${plan.planName}`}
                    title={plan.planName}
                    subtitle={`${plan.estimatedSales} estimados · ${plan.confirmedSales} confirmados`}
                    value={plan.estimatedRevenue}
                    maximum={data.topPlans[0]?.estimatedRevenue || 1}
                    trailing={money(plan.estimatedRevenue)}
                  />
                ))
              ) : (
                <Empty />
              )}
            </Panel>
          </View>
          <View style={styles.column}>
            <Panel title="Clientas más fieles" icon="heart-outline">
              {data.loyalClients.length ? (
                data.loyalClients.map((client: any) => (
                  <ProgressRow
                    key={client.userId}
                    title={`${client.name} ${client.lastname}`}
                    subtitle={`${client.purchases} planes · ${client.bookings} clases`}
                    value={client.purchases}
                    maximum={data.loyalClients[0]?.purchases || 1}
                    trailing={`${client.purchases} compras`}
                    color={colors.purple200}
                  />
                ))
              ) : (
                <Empty />
              )}
            </Panel>
          </View>
        </View>
      </>
    );
  };

  const renderSales = () => {
    const plans = detail?.byPlan?.plans ?? [];
    const series = detail?.timeseries?.series ?? [];
    return (
      <>
        <View style={styles.kpiGrid}>
          <Card
            label="Ingresos estimados"
            value={money(data?.sales.estimatedRevenue ?? 0)}
            icon="receipt-outline"
            color={colors.blue200}
          />
          <Card
            label="Ingresos confirmados"
            value={money(data?.sales.confirmedRevenue ?? 0)}
            icon="checkmark-circle-outline"
            color={colors.green200}
          />
          <Card
            label="Ventas estimadas"
            value={data?.sales.estimatedSales ?? 0}
            icon="shield-checkmark-outline"
            color={colors.green200}
          />
          <Card
            label="Ventas confirmadas"
            value={data?.sales.confirmedSales ?? 0}
            icon="hourglass-outline"
            color={colors.gold100}
          />
          <Card
            label="Pendientes de confirmar"
            value={data?.sales.pendingSales ?? 0}
            icon="hourglass-outline"
            color={colors.orange300}
          />
          <Card
            label="Tasa de confirmación"
            value={`${data?.sales.confirmationRate ?? 0}%`}
            icon="analytics-outline"
            color={colors.purple200}
          />
        </View>
        <Panel title="Ingresos estimados por periodo" icon="bar-chart-outline">
          <MiniBars series={series} />
        </Panel>
        <Panel title="Ingresos confirmados por periodo" icon="checkmark-circle-outline">
          <MiniBars series={series} revenueKey="confirmedRevenue" />
        </Panel>
        <Panel title="Ventas por plan" icon="card-outline">
          {plans.length ? (
            plans.map((plan: any) => (
              <ProgressRow
                key={`${plan.planId}-${plan.planName}`}
                title={plan.planName}
                subtitle={`${plan.estimatedSales} estimadas · ${plan.confirmedSales} confirmadas · ${plan.pendingSales} pendientes`}
                value={plan.estimatedRevenue}
                maximum={plans[0]?.estimatedRevenue || 1}
                trailing={`${money(plan.estimatedRevenue)} / ${money(plan.confirmedRevenue)}`}
                color={colors.green200}
              />
            ))
          ) : (
            <Empty />
          )}
        </Panel>
      </>
    );
  };

  const renderPlans = () => {
    const plans = detail?.utilization?.plans ?? [];
    const renewals = detail?.renewals;
    return (
      <>
        <View style={styles.kpiGrid}>
          <Card
            label="Planes estimados"
            value={data?.memberships.estimated ?? 0}
            icon="checkmark-done-outline"
            color={colors.green200}
          />
          <Card
            label="Planes confirmados"
            value={data?.memberships.confirmed ?? 0}
            icon="hourglass-outline"
            color={colors.orange300}
          />
          <Card
            label="Pendientes de confirmar"
            value={data?.memberships.pending ?? 0}
            icon="checkmark-circle-outline"
            color={colors.red300}
          />
          <Card
            label="Renovaciones"
            value={renewals?.renewals ?? 0}
            icon="refresh-outline"
            color={colors.green200}
          />
          <Card
            label="Clientas renovadas"
            value={renewals?.renewedClients ?? 0}
            icon="people-outline"
            color={colors.blue200}
          />
          <Card
            label="Días entre compras"
            value={renewals?.averageDaysBetweenPurchases ?? 0}
            icon="calendar-outline"
            color={colors.gold100}
          />
        </View>
        <Panel title="Utilización por plan" icon="speedometer-outline">
          {plans.length ? (
            plans.map((plan: any) => (
              <ProgressRow
                key={plan.planId}
                title={plan.planName}
                subtitle={`${plan.consumed}/${plan.contracted} créditos · ${plan.memberships} membresías`}
                value={plan.utilization}
                maximum={100}
                trailing={`${plan.utilization}%`}
                color={
                  plan.utilization >= 75 ? colors.green200 : colors.orange300
                }
              />
            ))
          ) : (
            <Empty />
          )}
        </Panel>
      </>
    );
  };

  const renderClasses = () => {
    const classes = detail?.ranking?.classes ?? [];
    const weekdaySchedules = detail?.occupancy?.weekdaySchedules ?? [];
    const saturdaySchedules = detail?.occupancy?.saturdaySchedules ?? [];
    const holidaySchedules = detail?.occupancy?.holidaySchedules ?? [];
    const scheduleGroups = [
      {
        key: "weekday",
        title: "Ocupación por horario · lunes a viernes",
        schedules: weekdaySchedules,
        color: colors.purple200,
      },
      {
        key: "saturday",
        title: "Ocupación por horario · sábados",
        schedules: saturdaySchedules,
        color: colors.gold100,
      },
      ...(holidaySchedules.length
        ? [
            {
              key: "holiday",
              title: "Ocupación por horario · feriados",
              schedules: holidaySchedules,
              color: colors.orange300,
            },
          ]
        : []),
    ];
    return (
      <>
        <View style={styles.kpiGrid}>
          <Card
            label="Clases"
            value={data?.classes.classes ?? 0}
            icon="calendar-outline"
            color={colors.brown200}
          />
          <Card
            label="Reservas"
            value={data?.classes.bookings ?? 0}
            icon="people-outline"
            color={colors.blue200}
          />
          <Card
            label="Asistencias"
            value={data?.classes.attended ?? 0}
            icon="checkmark-circle-outline"
            color={colors.green200}
          />
          <Card
            label="No-show"
            value={data?.classes.noShow ?? 0}
            icon="close-circle-outline"
            color={colors.red300}
          />
          <Card
            label="Cancelación"
            value={`${data?.classes.cancellationRate ?? 0}%`}
            icon="return-down-back-outline"
            color={colors.orange300}
          />
          <Card
            label="Clases llenas"
            value={data?.classes.fullClasses ?? 0}
            icon="flame-outline"
            color={colors.purple200}
          />
        </View>
        <Panel title="Clases con mayor demanda" icon="trophy-outline">
          {classes.length ? (
            classes.map((cls: any) => (
              <ProgressRow
                key={cls.classId}
                title={`${shortDate(cls.date)} · ${String(cls.startHour).slice(0, 5)}`}
                subtitle={`${cls.booked} reservas · ${cls.attended} asistencias · ${cls.cancelled} canceladas`}
                value={cls.occupancy}
                maximum={100}
                trailing={`${cls.occupancy}%`}
                color={colors.blue200}
              />
            ))
          ) : (
            <Empty />
          )}
        </Panel>
        {scheduleGroups.map((group) => (
          <Panel key={group.key} title={group.title} icon="time-outline">
            {group.schedules.length ? (
              group.schedules.map((item: any) => (
                <ProgressRow
                  key={item.scheduleId}
                  title={`${String(item.startHour).slice(0, 5)} — ${String(item.endHour).slice(0, 5)}`}
                  subtitle={`${item.classes} clases · ${item.booked}/${item.capacity} cupos`}
                  value={item.occupancy}
                  maximum={100}
                  trailing={`${item.occupancy}%`}
                  color={group.color}
                />
              ))
            ) : (
              <Empty />
            )}
          </Panel>
        ))}
      </>
    );
  };

  const renderClients = () => {
    const clients = detail?.ranking?.clients ?? [];
    const retention = detail?.retention;
    const cohorts = detail?.cohorts?.cohorts ?? [];
    const segments = detail?.segments?.segments ?? [];
    return (
      <>
        <View style={styles.kpiGrid}>
          <Card
            label="Clientas acumuladas al cierre"
            value={data?.clients.totalClients ?? 0}
            icon="people-outline"
            color={colors.brown200}
          />
          <Card
            label="Compradoras"
            value={data?.clients.buyingClients ?? 0}
            icon="bag-check-outline"
            color={colors.gold100}
          />
          <Card
            label="Nuevas clientas"
            value={data?.clients.newClients ?? 0}
            icon="person-add-outline"
            color={colors.blue200}
          />
          <Card
            label="Ficha nutricional"
            value={`${data?.clients.nutritionAdoption ?? 0}%`}
            icon="nutrition-outline"
            color={colors.orange300}
          />
          <Card
            label="Tasa de renovación"
            value={`${retention?.renewalRate ?? 0}%`}
            icon="refresh-outline"
            color={colors.green200}
          />
          <Card
            label="Retención 30 días"
            value={`${retention?.retained30 ?? 0}%`}
            icon="calendar-outline"
            color={colors.blue200}
          />
          <Card
            label="Retención 90 días"
            value={`${retention?.retained90 ?? 0}%`}
            icon="calendar-number-outline"
            color={colors.purple200}
          />
        </View>
        <Panel
          title="Clientas más fieles por actividad real"
          icon="heart-outline"
        >
          {clients.length ? (
            clients.map((client: any) => (
              <ProgressRow
                key={client.userId}
                title={`${client.name} ${client.lastname}`}
                subtitle={`${client.purchases} compras · ${money(client.revenue)} · ${client.bookings} clases`}
                value={client.purchases}
                maximum={clients[0]?.purchases || 1}
                trailing={`${client.purchases} compras`}
                color={colors.purple200}
              />
            ))
          ) : (
            <Empty />
          )}
        </Panel>
        <Panel
          title="Distribución por compras registradas"
          icon="pie-chart-outline"
        >
          {segments.length ? (
            segments.map((segment: any) => (
              <View key={segment.segment} style={styles.simpleRow}>
                <CustomText size="sm" weight="semibold" color="black100">
                  {segment.segment}
                </CustomText>
                <View style={{ alignItems: "flex-end" }}>
                  <CustomText size="sm" weight="bold" color="brown200">
                    {segment.clients}
                  </CustomText>
                  <CustomText size="xs" color="grey100">
                    {money(segment.revenue)}
                  </CustomText>
                </View>
              </View>
            ))
          ) : (
            <Empty />
          )}
        </Panel>
        <Panel title="Cohortes de renovación" icon="git-branch-outline">
          {cohorts.length ? (
            cohorts.map((cohort: any) => (
              <View
                key={`${cohort.cohortMonth}-${cohort.monthsSince}`}
                style={styles.simpleRow}
              >
                <CustomText size="sm" color="black100">
                  {shortDate(cohort.cohortMonth)} · mes {cohort.monthsSince}
                </CustomText>
                <CustomText size="sm" weight="bold" color="brown200">
                  {cohort.clients} clientas
                </CustomText>
              </View>
            ))
          ) : (
            <Empty />
          )}
        </Panel>
      </>
    );
  };

  const renderAlerts = () => {
    const alerts = detail?.alerts ?? {};
    const checks = detail?.quality?.checks ?? [];
    return (
      <>
        <Panel title="Alertas operativas actuales" icon="warning-outline">
          {Object.entries(ALERT_LABELS).map(([key, label]) => {
            const value = Number(alerts[key] ?? 0);
            return (
              <View key={key} style={styles.alertRow}>
                <View
                  style={[
                    styles.alertIcon,
                    {
                      backgroundColor: value
                        ? `${colors.red300}18`
                        : `${colors.green200}18`,
                    },
                  ]}
                >
                  <Ionicons
                    name={
                      value
                        ? "alert-circle-outline"
                        : "checkmark-circle-outline"
                    }
                    size={rw(18)}
                    color={value ? colors.red300 : colors.green200}
                  />
                </View>
                <CustomText size="sm" color="black100" style={{ flex: 1 }}>
                  {label}
                </CustomText>
                <CustomText
                  size="md"
                  weight="bold"
                  color={value ? "red300" : "brown200"}
                >
                  {value}
                </CustomText>
              </View>
            );
          })}
        </Panel>
        <Panel title="Calidad de datos" icon="shield-checkmark-outline">
          {checks.length ? (
            checks.map((check: any) => (
              <View key={check.key} style={styles.simpleRow}>
                <CustomText size="sm" color="black100">
                  {QUALITY_LABELS[check.key] ?? check.key}
                </CustomText>
                <CustomText
                  size="sm"
                  weight="bold"
                  style={{
                    color: check.informational
                      ? colors.orange300
                      : check.healthy
                        ? colors.green200
                        : colors.red300,
                  }}
                >
                  {check.informational
                    ? `${check.count} excluidos`
                    : check.healthy
                      ? "Correcto"
                      : check.count}
                </CustomText>
              </View>
            ))
          ) : (
            <Empty />
          )}
        </Panel>
      </>
    );
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + rh(18) }]}>
        <View style={styles.headerTitleRow}>
          <View>
            <CustomText
              size="xs"
              style={{ color: colors.beige200, letterSpacing: 0.5 }}
            >
              Panel de administración
            </CustomText>
            <CustomText size="xl" weight="bold" color="white100">
              Estadísticas
            </CustomText>
          </View>
          {data && (
            <View
              style={[
                styles.qualityBadge,
                {
                  backgroundColor: `${colors.green200}35`,
                },
              ]}
            >
              <Ionicons
                name="analytics-outline"
                size={rw(13)}
                color={colors.white100}
              />
              <CustomText size="xs" weight="semibold" color="white100">
                Ventas por fecha de contratación
              </CustomText>
            </View>
          )}
        </View>
        <View style={styles.periods}>
          {PERIODS.map((item) => (
            <TouchableOpacity
              key={item.value}
              style={[
                styles.periodButton,
                granularity === item.value && styles.periodButtonActive,
              ]}
              onPress={() => setGranularity(item.value)}
              activeOpacity={0.8}
            >
              <CustomText
                size="xs"
                weight="semibold"
                style={{
                  color:
                    granularity === item.value
                      ? colors.brown400
                      : colors.white100,
                }}
              >
                {item.label}
              </CustomText>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.periodSelectorCard}>
          {granularity === "day" && (
            <DatePickerField
              label="Día"
              value={selectedDay}
              onChange={setSelectedDay}
            />
          )}
          {granularity === "week" && (
            <View style={styles.rangeFields}>
              <View style={styles.dateField}>
                <DatePickerField
                  label="Desde"
                  value={weekFrom}
                  onChange={(value) => {
                    setWeekFrom(value);
                    if (value > weekTo) setWeekTo(addIsoDays(value, 6));
                  }}
                />
              </View>
              <View style={styles.dateField}>
                <DatePickerField
                  label="Hasta"
                  value={weekTo}
                  minDate={isoToPickerDate(weekFrom)}
                  maxDate={isoToPickerDate(addIsoDays(weekFrom, 3659))}
                  onChange={setWeekTo}
                />
              </View>
            </View>
          )}
          {granularity === "month" && (
            <DatePickerField
              label="Mes"
              value={selectedMonth}
              precision="month"
              onChange={setSelectedMonth}
            />
          )}
          {granularity === "year" && (
            <DatePickerField
              label="Año"
              value={selectedYear}
              precision="year"
              onChange={setSelectedYear}
            />
          )}
        </View>
        {data && (
          <View style={styles.periodFooter}>
            <CustomText size="xs" style={{ color: colors.beige200, flex: 1 }}>
              {data.period.from} — {data.period.to} · Ecuador
            </CustomText>
            {exportDomain && (
              <TouchableOpacity
                style={styles.exportButton}
                onPress={exportCsv}
                disabled={exporting}
                activeOpacity={0.8}
              >
                {exporting ? (
                  <ActivityIndicator size="small" color={colors.brown400} />
                ) : (
                  <Ionicons
                    name="download-outline"
                    size={rw(14)}
                    color={colors.brown400}
                  />
                )}
                <CustomText size="xs" weight="bold" color="brown400">
                  CSV
                </CustomText>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <View style={styles.sectionWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sections}
        >
          {SECTIONS.map((item) => (
            <TouchableOpacity
              key={item.value}
              style={[
                styles.sectionButton,
                section === item.value && styles.sectionButtonActive,
              ]}
              onPress={() => setSection(item.value)}
              activeOpacity={0.8}
            >
              <Ionicons
                name={item.icon as any}
                size={rw(14)}
                color={
                  section === item.value ? colors.white100 : colors.grey100
                }
              />
              <CustomText
                size="xs"
                weight="semibold"
                style={{
                  color:
                    section === item.value ? colors.white100 : colors.grey100,
                }}
              >
                {item.label}
              </CustomText>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.stateContainer}>
          <ActivityIndicator size="large" color={colors.brown200} />
          <CustomText size="sm" color="grey100">
            Calculando estadísticas...
          </CustomText>
        </View>
      ) : error ? (
        <View style={styles.stateContainer}>
          <Ionicons
            name="cloud-offline-outline"
            size={rw(48)}
            color={colors.grey100}
          />
          <CustomText size="sm" color="grey100" align="center">
            No se pudieron cargar las estadísticas
          </CustomText>
          <TouchableOpacity style={styles.retryButton} onPress={retry}>
            <CustomText size="sm" weight="bold" color="white100">
              Reintentar
            </CustomText>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            { maxWidth, alignSelf: "center", width: "100%" },
          ]}
        >
          {section === "overview" && renderOverview()}
          {section === "sales" && renderSales()}
          {section === "plans" && renderPlans()}
          {section === "classes" && renderClasses()}
          {section === "clients" && renderClients()}
          {section === "alerts" && renderAlerts()}
          <View style={{ height: rh(24) }} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white100 },
  header: {
    backgroundColor: colors.brown400,
    paddingHorizontal: rw(18),
    paddingBottom: rh(18),
    gap: rh(14),
  },
  headerTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: rw(10),
  },
  qualityBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(5),
    paddingHorizontal: rw(9),
    paddingVertical: rh(5),
    borderRadius: borderRadius.full,
  },
  periods: { flexDirection: "row", gap: rw(7) },
  periodSelectorCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    paddingHorizontal: rw(12),
    paddingVertical: rh(10),
  },
  rangeFields: { flexDirection: "row", gap: rw(10) },
  dateField: { flex: 1 },
  periodFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(10),
  },
  exportButton: {
    minWidth: rw(66),
    minHeight: rh(30),
    paddingHorizontal: rw(10),
    borderRadius: borderRadius.full,
    backgroundColor: colors.beige100,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: rw(5),
  },
  periodButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: rh(8),
    borderRadius: borderRadius.full,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  periodButtonActive: { backgroundColor: colors.white100 },
  sectionWrapper: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.beige100,
  },
  sections: { paddingHorizontal: rw(12), paddingVertical: rh(9), gap: rw(7) },
  sectionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(5),
    paddingHorizontal: rw(12),
    paddingVertical: rh(8),
    borderRadius: borderRadius.full,
    backgroundColor: colors.beige100,
  },
  sectionButtonActive: { backgroundColor: colors.brown200 },
  content: { padding: rw(15), gap: rh(14) },
  stateContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: rh(12),
    paddingHorizontal: rw(30),
  },
  retryButton: {
    backgroundColor: colors.brown200,
    paddingHorizontal: rw(28),
    paddingVertical: rh(11),
    borderRadius: borderRadius.lg,
  },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: rw(9) },
  kpiCard: {
    width: "31%",
    minWidth: rw(110),
    flexGrow: 1,
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: rw(14),
    gap: rh(5),
    borderTopWidth: 3,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  iconCircle: {
    width: rw(34),
    height: rw(34),
    borderRadius: rw(17),
    justifyContent: "center",
    alignItems: "center",
  },
  comparisonRow: { flexDirection: "row", alignItems: "center", gap: rw(3) },
  panel: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(9),
    padding: rw(14),
  },
  panelIcon: {
    width: rw(28),
    height: rw(28),
    borderRadius: rw(14),
    backgroundColor: colors.beige100,
    justifyContent: "center",
    alignItems: "center",
  },
  divider: { height: 1, backgroundColor: colors.beige100 },
  panelBody: { padding: rw(14), gap: rh(13) },
  columns: { gap: rh(14) },
  column: { flex: 1 },
  progressRow: { gap: rh(7), paddingVertical: rh(3) },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: rw(10),
  },
  progressTrack: {
    height: rh(6),
    backgroundColor: colors.beige100,
    borderRadius: borderRadius.full,
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: borderRadius.full },
  bars: {
    alignItems: "flex-end",
    gap: rw(10),
    minHeight: rh(160),
    paddingVertical: rh(5),
  },
  barItem: {
    width: rw(64),
    height: rh(150),
    alignItems: "center",
    justifyContent: "flex-end",
    gap: rh(5),
  },
  barTrack: {
    width: rw(28),
    height: rh(105),
    borderRadius: borderRadius.md,
    backgroundColor: colors.beige100,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  barFill: {
    width: "100%",
    backgroundColor: colors.green200,
    borderRadius: borderRadius.md,
  },
  simpleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: rw(12),
    paddingVertical: rh(7),
    borderBottomWidth: 1,
    borderBottomColor: colors.beige100,
  },
  alertRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(10),
    paddingVertical: rh(7),
    borderBottomWidth: 1,
    borderBottomColor: colors.beige100,
  },
  alertIcon: {
    width: rw(34),
    height: rw(34),
    borderRadius: rw(17),
    justifyContent: "center",
    alignItems: "center",
  },
});
