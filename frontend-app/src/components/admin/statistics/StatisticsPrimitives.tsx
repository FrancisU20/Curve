import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CustomText } from "@/components/common/CustomText";
import { borderRadius, colors, rh, rw } from "@/theme";
import type { SalesSeriesPoint } from "@/types";
import { money, shortDate } from "./statistics.utils";

type RevenueKey =
  | "totalRevenue"
  | "confirmedRevenue"
  | "pendingRevenue"
  | "cumulativeTotalRevenue"
  | "cumulativeConfirmedRevenue"
  | "cumulativePendingRevenue";

export function StatisticsCard({
  label,
  value,
  icon,
  color,
  comparison,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  color: string;
  comparison?: number | null;
}) {
  return (
    <View style={[styles.kpiCard, { borderTopColor: color }]}>
      <View style={[styles.iconCircle, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={rw(18)} color={color} />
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

export function StatisticsPanel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  children: React.ReactNode;
}) {
  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <View style={styles.panelIcon}>
          <Ionicons name={icon} size={rw(15)} color={colors.brown200} />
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

export function StatisticsProgressRow({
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
        <CustomText size="sm" weight="bold" color="brown200">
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
    backgroundColor: colors.beige100,
    justifyContent: "center",
    alignItems: "center",
  },
  divider: { height: 1, backgroundColor: colors.beige100 },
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
});
