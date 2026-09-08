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
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  StatisticsClassesSection,
  StatisticsClientsSection,
  StatisticsOverviewSection,
  StatisticsPlansSection,
  StatisticsSalesSection,
} from "@/components/admin/statistics/StatisticsSections";
import {
  addIsoDays,
  csvCell,
  ecuadorToday,
  isoToPickerDate,
  monthBounds,
  weekBounds,
  yearBounds,
} from "@/components/admin/statistics/statistics.utils";
import { CustomText } from "@/components/common/CustomText";
import { DatePickerField } from "@/components/common/DatePickerField";
import { useSnackBar } from "@/components/common/CustomSnackBar";
import { adminStatisticsService } from "@/services/adminStatistics.service";
import { borderRadius, colors, rh, rw, useResponsive } from "@/theme";
import type {
  AdminStatisticsDetail,
  AdminStatisticsDomain,
  AdminStatisticsGranularity,
  StatisticsQuery,
} from "@/types";

type Section = "overview" | "sales" | "plans" | "classes" | "clients";

const PERIODS: Array<{ value: AdminStatisticsGranularity; label: string }> = [
  { value: "day", label: "Día" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mes" },
  { value: "year", label: "Año" },
];

const SECTIONS: Array<{
  value: Section;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}> = [
  { value: "overview", label: "Resumen", icon: "grid-outline" },
  { value: "sales", label: "Ventas", icon: "cash-outline" },
  { value: "plans", label: "Planes", icon: "card-outline" },
  { value: "classes", label: "Clases", icon: "calendar-outline" },
  { value: "clients", label: "Clientas", icon: "people-outline" },
];

const INITIAL_DAY = ecuadorToday();
const INITIAL_WEEK = weekBounds(INITIAL_DAY);

function exportDomain(section: Section): AdminStatisticsDomain {
  if (section === "plans" || section === "classes" || section === "clients") {
    return section;
  }
  return "sales";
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

  const detailQuery = useQuery<AdminStatisticsDetail | null>({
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
        const [byPlan, renewals] = await Promise.all([
          adminStatisticsService.salesByPlan(query),
          adminStatisticsService.membershipsRenewals(query),
        ]);
        return { byPlan, renewals };
      }
      if (section === "classes") {
        const [ranking, occupancy] = await Promise.all([
          adminStatisticsService.classesRanking(query),
          adminStatisticsService.classesOccupancy(query),
        ]);
        return { ranking, occupancy };
      }
      if (section === "clients") {
        const [ranking, retention, segments] = await Promise.all([
          adminStatisticsService.clientsRanking(query),
          adminStatisticsService.clientsRetention(query),
          adminStatisticsService.clientsSegments(query),
        ]);
        return { ranking, retention, segments };
      }
      return null;
    },
    staleTime: 60_000,
  });

  const data = overviewQuery.data;
  const detail = detailQuery.data;
  const loading =
    overviewQuery.isLoading ||
    (section !== "overview" && detailQuery.isLoading);
  const error = overviewQuery.isError || detailQuery.isError;
  const domain = exportDomain(section);

  const retry = () => {
    void overviewQuery.refetch();
    if (section !== "overview") void detailQuery.refetch();
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const result = await adminStatisticsService.exportData(domain, query);
      const csv = [
        result.columns.map(csvCell).join(","),
        ...result.rows.map((row) =>
          result.columns.map((column) => csvCell(row[column])).join(","),
        ),
      ].join("\n");
      const filename = `curve-${domain}-${selectedBounds.from}-${selectedBounds.to}.csv`;

      if (Platform.OS === "web") {
        const url = URL.createObjectURL(
          new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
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

  const renderContent = () => {
    if (!data) return null;
    if (section === "sales") {
      return <StatisticsSalesSection data={data} detail={detail} />;
    }
    if (section === "plans") {
      return <StatisticsPlansSection data={data} detail={detail} />;
    }
    if (section === "classes") {
      return <StatisticsClassesSection data={data} detail={detail} />;
    }
    if (section === "clients") {
      return <StatisticsClientsSection data={data} detail={detail} />;
    }
    return <StatisticsOverviewSection data={data} />;
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + rh(18) }]}>
        <View style={styles.headerTitleRow}>
          <View>
            <CustomText size="xs" style={styles.headerEyebrow}>
              Panel de administración
            </CustomText>
            <CustomText size="xl" weight="bold" color="white100">
              Estadísticas
            </CustomText>
          </View>
          {data && (
            <View style={styles.qualityBadge}>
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
            <CustomText size="xs" style={styles.periodLabel}>
              {data.period.from} — {data.period.to} · Ecuador
            </CustomText>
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
                name={item.icon}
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
                    section === item.value
                      ? colors.white100
                      : colors.grey100,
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
          {renderContent()}
          <View style={styles.bottomSpacer} />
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
  headerEyebrow: { color: colors.beige200, letterSpacing: 0.5 },
  qualityBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(5),
    paddingHorizontal: rw(9),
    paddingVertical: rh(5),
    borderRadius: borderRadius.full,
    backgroundColor: `${colors.green200}35`,
  },
  periods: { flexDirection: "row", gap: rw(7) },
  periodButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: rh(8),
    borderRadius: borderRadius.full,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  periodButtonActive: { backgroundColor: colors.white100 },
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
  periodLabel: { color: colors.beige200, flex: 1 },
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
  bottomSpacer: { height: rh(24) },
});
