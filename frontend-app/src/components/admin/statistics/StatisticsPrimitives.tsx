import React from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle, G, Polyline } from "react-native-svg";
import { CustomText } from "@/components/common/CustomText";
import { borderRadius, colors, rh, rw } from "@/theme";
import type { SalesSeriesPoint } from "@/types";
import { money, moneyShort, niceAxisMax, shortDate } from "./statistics.utils";

type RevenueKey =
  | "totalRevenue"
  | "confirmedRevenue"
  | "pendingRevenue"
  | "cumulativeTotalRevenue"
  | "cumulativeConfirmedRevenue"
  | "cumulativePendingRevenue";

/** Mini gráfico de línea — tendencia reciente dentro de una StatisticsCard. */
export function StatisticsSparkline({
  data,
  color,
  width = rw(56),
  height = rh(28),
}: {
  data: number[];
  color: string;
  width?: number;
  height?: number;
}) {
  if (data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const step = width / (data.length - 1);
  const points = data
    .map((v, i) => `${i * step},${height - ((v - min) / range) * (height - 4) - 2}`)
    .join(" ");
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function StatisticsCard({
  label,
  value,
  icon,
  color,
  comparison,
  comparisonLabel = "vs. periodo anterior",
  sparkline,
  showInfo = true,
  style,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  color: string;
  comparison?: number | null;
  comparisonLabel?: string;
  sparkline?: number[];
  showInfo?: boolean;
  style?: import("react-native").ViewStyle;
}) {
  const hasComparison = comparison !== undefined && comparison !== null;
  const trend = !hasComparison || comparison === 0 ? "flat" : comparison > 0 ? "up" : "down";
  const trendColor =
    trend === "up" ? colors.green200 : trend === "down" ? colors.red300 : colors.grey100;

  return (
    <View style={[styles.kpiCard, { borderTopColor: color }, style]}>
      <View style={styles.kpiTopRow}>
        <View style={styles.kpiHeadGroup}>
          <View style={[styles.iconCircle, { backgroundColor: `${color}18` }]}>
            <Ionicons name={icon} size={rw(16)} color={color} />
          </View>
          <View style={styles.kpiLabelGroup}>
            <CustomText size="xs" color="grey100" numberOfLines={2} style={styles.grow}>
              {label}
            </CustomText>
            {showInfo && (
              <Ionicons name="information-circle-outline" size={rw(12)} color={colors.grey100} />
            )}
          </View>
        </View>
        {!!sparkline?.length && <StatisticsSparkline data={sparkline} color={color} />}
      </View>

      <CustomText size="xl" weight="bold" color="black100">
        {value}
      </CustomText>

      <View style={styles.comparisonRow}>
        {trend !== "flat" && (
          <Ionicons
            name={trend === "up" ? "trending-up" : "trending-down"}
            size={rw(12)}
            color={trendColor}
          />
        )}
        <CustomText size="xs" style={{ color: trendColor }}>
          {trend === "flat" ? `— ${hasComparison ? comparison : 0}%` : `${comparison! >= 0 ? "+" : ""}${comparison}%`}
        </CustomText>
        <CustomText size="xs" color="grey100">
          {comparisonLabel}
        </CustomText>
      </View>
    </View>
  );
}

export function StatisticsPanel({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  children: React.ReactNode;
}) {
  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <View style={styles.panelIcon}>
          <Ionicons name={icon} size={rw(15)} color={colors.grey200} />
        </View>
        <View>
          <CustomText size="md" weight="bold" color="grey200">
            {title}
          </CustomText>
          {!!subtitle && (
            <CustomText size="xs" color="grey100">
              {subtitle}
            </CustomText>
          )}
        </View>
      </View>
      <View style={styles.divider} />
      <View style={styles.panelBody}>{children}</View>
    </View>
  );
}

export function StatisticsProgressRow({
  title,
  subtitle,
  value,
  maximum,
  trailing,
  color = colors.grey200,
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
        <View style={styles.grow}>
          <CustomText size="sm" weight="semibold" color="black100">
            {title}
          </CustomText>
          {!!subtitle && (
            <CustomText size="xs" color="grey100">
              {subtitle}
            </CustomText>
          )}
        </View>
        <CustomText size="sm" weight="bold" color="grey200">
          {trailing}
        </CustomText>
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${width}%`, backgroundColor: color },
          ]}
        />
      </View>
    </View>
  );
}

export function StatisticsMiniBars({
  series,
  revenueKey = "cumulativeTotalRevenue",
  emptyMessage = "No hubo ventas en el periodo seleccionado.",
}: {
  series: SalesSeriesPoint[];
  revenueKey?: RevenueKey;
  emptyMessage?: string;
}) {
  const value = (item: SalesSeriesPoint) => Number(item[revenueKey] ?? 0);
  const max = Math.max(1, ...series.map(value));
  if (!series.length || !series.some((item) => value(item) > 0)) {
    return (
      <CustomText size="sm" color="grey100" align="center">
        {emptyMessage}
      </CustomText>
    );
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator
      style={styles.miniBarsScroll}
      contentContainerStyle={styles.bars}
    >
      {series.map((item) => (
        <View key={item.period} style={styles.barItem}>
          <CustomText size="xs" weight="semibold" color="grey200">
            {money(value(item))}
          </CustomText>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                {
                  height: `${
                    value(item) ? Math.max(6, (value(item) / max) * 100) : 0
                  }%`,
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

/** Barras apiladas (confirmado + por confirmar) con eje Y y leyenda. */
export function StatisticsRevenueChart({
  series,
  emptyMessage = "No hubo ventas en el periodo seleccionado.",
}: {
  series: SalesSeriesPoint[];
  emptyMessage?: string;
}) {
  const total = (item: SalesSeriesPoint) =>
    item.cumulativeConfirmedRevenue + item.cumulativePendingRevenue;
  if (!series.length || !series.some((item) => total(item) > 0)) {
    return (
      <CustomText size="sm" color="grey100" align="center">
        {emptyMessage}
      </CustomText>
    );
  }

  const CHART_H = rh(180);
  const max = niceAxisMax(Math.max(...series.map(total)));
  const gridLines = [1, 0.75, 0.5, 0.25, 0];

  return (
    <View>
      <View style={styles.chartLegendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.green200 }]} />
          <CustomText size="xs" color="grey100">Confirmados</CustomText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.beige200 }]} />
          <CustomText size="xs" color="grey100">Por confirmar</CustomText>
        </View>
      </View>

      <View style={styles.chartRow}>
        {/* Eje Y */}
        <View style={[styles.yAxis, { height: CHART_H }]}>
          {gridLines.map((f) => (
            <CustomText key={f} size="xs" color="grey100" style={styles.yAxisLabel}>
              {moneyShort(max * f)}
            </CustomText>
          ))}
        </View>

        {/* Área de barras */}
        <ScrollView horizontal showsHorizontalScrollIndicator style={styles.grow}>
          <View style={[styles.plotArea, { height: CHART_H }]}>
            {gridLines.map((f) => (
              <View key={f} style={[styles.gridLine, { bottom: `${f * 100}%` }]} />
            ))}
            <View style={styles.barsRow}>
              {series.map((item) => {
                const confirmed = item.cumulativeConfirmedRevenue;
                const pending = item.cumulativePendingRevenue;
                const confirmedH = Math.max(0, (confirmed / max) * CHART_H);
                const pendingH = Math.max(0, (pending / max) * CHART_H);
                return (
                  <View key={item.period} style={styles.barCol}>
                    <CustomText size="xs" weight="semibold" color="grey200">
                      {moneyShort(total(item))}
                    </CustomText>
                    <View style={[styles.stackedBar, { height: confirmedH + pendingH }]}>
                      <View style={[styles.barSegment, { height: pendingH, backgroundColor: colors.beige200 }]} />
                      <View style={[styles.barSegment, { height: confirmedH, backgroundColor: colors.green200 }]} />
                    </View>
                    <CustomText size="xs" color="grey100">{shortDate(item.period)}</CustomText>
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

/** Dona de participación por segmento (ej. ventas por plan) con leyenda. */
export function StatisticsDonutChart({
  segments,
  centerValue,
  centerLabel,
  size = rw(132),
  strokeWidth = rw(20),
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  centerValue: string | number;
  centerLabel: string;
  size?: number;
  strokeWidth?: number;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let acc = 0;

  return (
    <View style={styles.donutRow}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <G rotation={-90} originX={size / 2} originY={size / 2}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={colors.grey50}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {segments.map((seg, i) => {
              const dash = (seg.value / total) * circumference;
              const el = (
                <Circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  fill="none"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-acc}
                />
              );
              acc += dash;
              return el;
            })}
          </G>
        </Svg>
        <View style={styles.donutCenter} pointerEvents="none">
          <CustomText size="xl" weight="bold" color="black100">{centerValue}</CustomText>
          <CustomText size="xs" color="grey100">{centerLabel}</CustomText>
        </View>
      </View>

      <View style={styles.donutLegend}>
        {segments.map((seg) => (
          <View key={seg.label} style={styles.donutLegendRow}>
            <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
            <CustomText size="xs" color="black100" style={styles.grow} numberOfLines={1}>
              {seg.label}
            </CustomText>
            <CustomText size="xs" weight="bold" color="black100">
              {seg.value}
            </CustomText>
            <CustomText size="xs" color="grey100" style={styles.donutPct}>
              {total ? ((seg.value / total) * 100).toFixed(1) : "0.0"}%
            </CustomText>
          </View>
        ))}
      </View>
    </View>
  );
}

export interface StatisticsRankRow {
  key: string;
  primary: string;
  cells: string[];
  progress: number;
}

/** Tabla numerada con barra de progreso (ej. "Planes más vendidos"). */
export function StatisticsRankTable({
  title,
  icon,
  columns,
  rows,
  onViewAll,
}: {
  title: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  columns: string[];
  rows: StatisticsRankRow[];
  onViewAll?: () => void;
}) {
  return (
    <View style={styles.panel}>
      <View style={styles.rankHeader}>
        <View style={styles.panelHeader}>
          <View style={styles.panelIcon}>
            <Ionicons name={icon} size={rw(15)} color={colors.grey200} />
          </View>
          <CustomText size="md" weight="bold" color="grey200">{title}</CustomText>
        </View>
        {!!onViewAll && (
          <TouchableOpacity onPress={onViewAll} style={styles.viewAllBtn} activeOpacity={0.7}>
            <CustomText size="xs" weight="semibold" color="grey200">Ver todos</CustomText>
            <Ionicons name="chevron-forward" size={rw(12)} color={colors.grey200} />
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.divider} />

      {rows.length === 0 ? (
        <View style={styles.panelBody}>
          <StatisticsEmpty />
        </View>
      ) : (
        <View style={styles.rankBody}>
          <View style={styles.rankColHeaderRow}>
            {columns.map((c, i) => (
              <CustomText
                key={c}
                size="xs"
                color="grey100"
                style={i === 0 ? styles.rankColFirst : styles.rankColRest}
              >
                {c}
              </CustomText>
            ))}
          </View>
          {rows.map((row, i) => (
            <View key={row.key} style={[styles.rankRow, i < rows.length - 1 && styles.rankRowBorder]}>
              <View style={styles.rankRowTop}>
                <View style={styles.rankNumBadge}>
                  <CustomText size="xs" weight="bold" color="grey200">{i + 1}</CustomText>
                </View>
                <CustomText size="sm" weight="semibold" color="black100" style={styles.grow} numberOfLines={1}>
                  {row.primary}
                </CustomText>
                {row.cells.map((c, ci) => (
                  <CustomText key={ci} size="sm" color="grey100" style={styles.rankCell}>
                    {c}
                  </CustomText>
                ))}
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${row.progress}%`, backgroundColor: colors.green200 }]} />
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function StatisticsEmpty({
  message = "Sin información para este periodo",
}: {
  message?: string;
}) {
  return (
    <CustomText size="sm" color="grey100" align="center">
      {message}
    </CustomText>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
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
    backgroundColor: colors.grey50,
    justifyContent: "center",
    alignItems: "center",
  },
  divider: { height: 1, backgroundColor: colors.grey50 },
  panelBody: { padding: rw(14), gap: rh(13) },
  progressRow: { gap: rh(7), paddingVertical: rh(3) },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: rw(10),
  },
  progressTrack: {
    height: rh(6),
    backgroundColor: colors.grey50,
    borderRadius: borderRadius.full,
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: borderRadius.full },
  // width:'100%' fuerza a que el ScrollView horizontal establezca su
  // propia caja con overflow acotado — sin esto, en web el contenido se
  // recortaba con el `overflow: hidden` del panel contenedor en vez de
  // quedar scrolleable dentro del propio ScrollView.
  miniBarsScroll: { width: "100%" },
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
    backgroundColor: colors.grey50,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  barFill: {
    width: "100%",
    backgroundColor: colors.green200,
    borderRadius: borderRadius.md,
  },

  // ── KPI card v2 (sparkline + delta) ──────────────────────────────────────
  kpiTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  kpiHeadGroup: { flexDirection: "row", alignItems: "center", gap: rw(8), flexShrink: 1 },
  kpiLabelGroup: { flexDirection: "row", alignItems: "center", gap: rw(3), flexShrink: 1 },

  // ── Revenue chart ─────────────────────────────────────────────────────────
  chartLegendRow: { flexDirection: "row", gap: rw(16), marginBottom: rh(10) },
  legendItem: { flexDirection: "row", alignItems: "center", gap: rw(6) },
  legendDot: { width: rw(8), height: rw(8), borderRadius: rw(4) },
  chartRow: { flexDirection: "row" },
  yAxis: { justifyContent: "space-between", paddingRight: rw(8) },
  yAxisLabel: { textAlign: "right" },
  plotArea: { position: "relative", justifyContent: "flex-end" },
  gridLine: {
    position: "absolute", left: 0, right: 0,
    height: 1, backgroundColor: colors.grey50,
  },
  barsRow: { flexDirection: "row", alignItems: "flex-end", gap: rw(14), paddingHorizontal: rw(4) },
  barCol: { width: rw(52), alignItems: "center", gap: rh(4) },
  stackedBar: {
    width: rw(26),
    borderRadius: borderRadius.sm,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  barSegment: { width: "100%" },

  // ── Donut chart ───────────────────────────────────────────────────────────
  donutRow: { flexDirection: "row", alignItems: "center", gap: rw(18), flexWrap: "wrap" },
  donutCenter: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: "center", alignItems: "center",
  },
  donutLegend: { flexGrow: 1, minWidth: rw(160), gap: rh(10) },
  donutLegendRow: { flexDirection: "row", alignItems: "center", gap: rw(8) },
  donutPct: { minWidth: rw(42), textAlign: "right" },

  // ── Rank table ────────────────────────────────────────────────────────────
  rankHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingRight: rw(14) },
  viewAllBtn: { flexDirection: "row", alignItems: "center", gap: rw(3) },
  rankBody: { paddingHorizontal: rw(14), paddingVertical: rh(10), gap: rh(12) },
  rankColHeaderRow: { flexDirection: "row", gap: rw(8), paddingBottom: rh(2) },
  rankColFirst: { flex: 1 },
  rankColRest: { width: rw(64), textAlign: "right" },
  rankRow: { gap: rh(6), paddingBottom: rh(10) },
  rankRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.grey50 },
  rankRowTop: { flexDirection: "row", alignItems: "center", gap: rw(8) },
  rankNumBadge: {
    width: rw(20), height: rw(20), borderRadius: rw(10),
    backgroundColor: colors.grey50,
    justifyContent: "center", alignItems: "center",
  },
  rankCell: { width: rw(64), textAlign: "right" },
});
