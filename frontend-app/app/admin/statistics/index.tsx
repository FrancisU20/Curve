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
import { useRouter } from "expo-router";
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
  shortDate,
  weekBounds,
  yearBounds,
} from "@/components/admin/statistics/statistics.utils";
import { CustomText } from "@/components/common/CustomText";
import { DatePickerField } from "@/components/common/DatePickerField";
import { useSnackBar } from "@/components/common/CustomSnackBar";
import { adminStatisticsService } from "@/services/adminStatistics.service";
import { performLogout } from "@/utils/logout";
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
  const router = useRouter();
  const { width, isTablet } = useResponsive();
  const maxWidth = Math.min(width, 1600);
  const isMobile = !isTablet;
  // Solo en móvil el selector de período + fecha necesita ir en una fila
  // scrolleable; en web/tablet entra sin scroll con el wrap normal.
  const ControlsWrapper = isMobile ? ScrollView : View;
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

  const handleLogout = async () => {
    const handled = await performLogout();
    if (!handled) router.replace('/login');
  };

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

  // Etiqueta legible del período activo — sirve de referencia visual fija
  // bajo las pestañas, ya que en móvil ya no se ve el rango de fechas.
  const periodLabel = useMemo(() => {
    if (granularity === "day") {
      const label = new Date(`${selectedDay}T00:00:00`).toLocaleDateString("es-EC", {
        day: "numeric", month: "long", year: "numeric",
      });
      return label.charAt(0).toUpperCase() + label.slice(1);
    }
    if (granularity === "week") {
      return `Semana del ${shortDate(weekFrom)} al ${shortDate(weekTo)}`;
    }
    if (granularity === "year") return selectedYear.slice(0, 4);
    const label = new Date(`${selectedMonth}T00:00:00`).toLocaleDateString("es-EC", {
      month: "long", year: "numeric",
    });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [granularity, selectedDay, weekFrom, weekTo, selectedMonth, selectedYear]);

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
      return <StatisticsSalesSection data={data} detail={detail} bounds={selectedBounds} />;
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
    return <StatisticsOverviewSection data={data} onViewAll={setSection} bounds={selectedBounds} />;
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + rh(18) }]}>
        <View style={styles.headerTitleRow}>
          <View>
            <CustomText size="xs" style={styles.headerEyebrow}>
              Panel de administración
            </CustomText>
            <CustomText size="xl" weight="bold" color="black100">
              Estadísticas
            </CustomText>
            <CustomText size="xs" color="grey100">
              Analiza el desempeño de tu negocio en tiempo real
            </CustomText>
          </View>
          <TouchableOpacity
            onPress={handleLogout}
            style={styles.logoutBtn}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={rw(18)} color={colors.grey100} />
          </TouchableOpacity>
        </View>

        <ControlsWrapper
          {...(isMobile
            ? {
                horizontal: true,
                showsHorizontalScrollIndicator: true,
                style: styles.controlsScroll,
                contentContainerStyle: styles.controlsRow,
              }
            : { style: [styles.controlsRow, styles.controlsRowWrap] })}
        >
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
                      granularity === item.value ? colors.white100 : colors.grey100,
                  }}
                >
                  {item.label}
                </CustomText>
              </TouchableOpacity>
            ))}
          </View>

          {granularity === "week" ? (
            <View style={styles.dateFieldWrap}>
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
            </View>
          ) : (
            <View style={isMobile ? styles.dateFieldWrapCompact : styles.dateFieldWrap}>
              {granularity === "day" && (
                <DatePickerField value={selectedDay} onChange={setSelectedDay} compact={isMobile} />
              )}
              {granularity === "month" && (
                <DatePickerField
                  value={selectedMonth}
                  precision="month"
                  onChange={setSelectedMonth}
                  compact={isMobile}
                />
              )}
              {granularity === "year" && (
                <DatePickerField
                  value={selectedYear}
                  precision="year"
                  onChange={setSelectedYear}
                  compact={isMobile}
                />
              )}
            </View>
          )}

          {!isMobile && <View style={styles.grow} />}

          {!isMobile && data && (
            <CustomText size="xs" color="grey100">
              {data.period.from} — {data.period.to} · Ecuador
            </CustomText>
          )}
        </ControlsWrapper>
      </View>

      <View style={styles.sectionWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator
          contentContainerStyle={styles.sections}
          style={styles.sectionsScroll}
        >
          {SECTIONS.map((item) => (
            <TouchableOpacity
              key={item.value}
              style={[
                isMobile ? styles.sectionButtonIcon : styles.sectionButton,
                section === item.value && styles.sectionButtonActive,
              ]}
              onPress={() => setSection(item.value)}
              activeOpacity={0.8}
              accessibilityLabel={item.label}
            >
              <Ionicons
                name={item.icon}
                size={rw(14)}
                color={
                  section === item.value ? colors.white100 : colors.grey100
                }
              />
              {!isMobile && (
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
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>

        {data && (
          <TouchableOpacity
            style={styles.exportBtn}
            onPress={exportCsv}
            disabled={exporting}
            activeOpacity={0.8}
            accessibilityLabel="Exportar"
          >
            {exporting ? (
              <ActivityIndicator size="small" color={colors.white100} />
            ) : (
              <Ionicons name="download-outline" size={rw(18)} color={colors.white100} />
            )}
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.stateContainer}>
          <ActivityIndicator size="large" color={colors.grey200} />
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
          <View style={styles.periodBanner}>
            <Ionicons name="calendar-outline" size={rw(13)} color={colors.grey200} />
            <CustomText size="xs" weight="semibold" color="grey200">
              Estadísticas de {periodLabel}
            </CustomText>
          </View>
          {renderContent()}
          <View style={styles.bottomSpacer} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white100 },
  grow: { flex: 1 },
  header: {
    backgroundColor: colors.white100,
    paddingHorizontal: rw(18),
    paddingBottom: rh(18),
    gap: rh(14),
    borderBottomWidth: 1,
    borderBottomColor: colors.grey50,
  },
  headerTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: rw(10),
    flexWrap: "wrap",
  },
  headerEyebrow: { color: colors.grey100, letterSpacing: 0.5 },
  logoutBtn: {
    width: rw(32),
    height: rw(32),
    borderRadius: rw(16),
    backgroundColor: colors.grey50,
    justifyContent: "center",
    alignItems: "center",
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(8),
    // flexGrow para que el content container del ScrollView ocupe todo el
    // ancho visible cuando el contenido entra sin scroll — si no, el
    // marginLeft:'auto' del calendario no tiene espacio libre al cual
    // empujarse y queda pegado al segmentado.
    flexGrow: 1,
    minWidth: "100%",
  },
  controlsRowWrap: { flexWrap: "wrap" },
  controlsScroll: { width: "100%" },
  periods: {
    flexDirection: "row",
    gap: rw(2),
    backgroundColor: colors.grey50,
    borderRadius: borderRadius.full,
    padding: rw(3),
  },
  periodButton: {
    alignItems: "center",
    paddingHorizontal: rw(10),
    paddingVertical: rh(7),
    borderRadius: borderRadius.full,
  },
  periodButtonActive: { backgroundColor: colors.grey200 },
  dateFieldWrap: { flexShrink: 1, minWidth: rw(150), maxWidth: rw(220) },
  dateFieldWrapCompact: { marginLeft: "auto" },
  rangeFields: { flexDirection: "row", gap: rw(10) },
  dateField: { flex: 1 },
  sectionWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(8),
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    marginHorizontal: rw(18),
    marginTop: rh(14),
    paddingHorizontal: rw(10),
    paddingVertical: rh(8),
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  periodBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(6),
    alignSelf: "center",
    paddingHorizontal: rw(12),
    paddingVertical: rh(6),
    borderRadius: borderRadius.full,
    backgroundColor: colors.grey50,
  },
  // minWidth: 0 es necesario para que el ScrollView de verdad se achique
  // dentro del row en vez de empujar/superponerse con exportBtn — un
  // flex item en web no se encoge más allá de su contenido a menos que
  // se le fuerce min-width:0 (default de flexbox es min-width:auto).
  sectionsScroll: { flexShrink: 1, minWidth: 0 },
  sections: { gap: rw(7) },
  sectionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(5),
    paddingHorizontal: rw(12),
    paddingVertical: rh(8),
    borderRadius: borderRadius.full,
    backgroundColor: colors.grey50,
  },
  // Solo íconos en móvil — mismo tamaño que exportBtn para que todas las
  // pestañas + exportar quepan en una fila sin scroll.
  sectionButtonIcon: {
    width: rw(36),
    height: rw(36),
    borderRadius: rw(18),
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.grey50,
  },
  sectionButtonActive: { backgroundColor: colors.grey200 },
  exportBtn: {
    flexShrink: 0,
    marginLeft: "auto",
    width: rw(36),
    height: rw(36),
    borderRadius: rw(18),
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.grey200,
  },
  content: { padding: rw(15), gap: rh(14) },
  stateContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: rh(12),
    paddingHorizontal: rw(30),
  },
  retryButton: {
    backgroundColor: colors.grey200,
    paddingHorizontal: rw(28),
    paddingVertical: rh(11),
    borderRadius: borderRadius.lg,
  },
  bottomSpacer: { height: rh(24) },
});
