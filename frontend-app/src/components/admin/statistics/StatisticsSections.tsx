import React from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CustomText } from "@/components/common/CustomText";
import { borderRadius, colors, rh, rw } from "@/theme";
import type {
  AdminStatisticsDetail,
  AdminStatisticsOverview,
  ClassRankingStatistics,
  ClientRankingStatistics,
  ScheduleOccupancyStatistics,
} from "@/types";
import {
  StatisticsCard as Card,
  StatisticsEmpty as Empty,
  StatisticsMiniBars as MiniBars,
  StatisticsPanel as Panel,
  StatisticsProgressRow as ProgressRow,
} from "./StatisticsPrimitives";
import { money, shortDate } from "./statistics.utils";

interface SectionProps {
  data: AdminStatisticsOverview;
  detail?: AdminStatisticsDetail | null;
}

export function StatisticsOverviewSection({
  data,
}: Pick<SectionProps, "data">) {
  const totalRevenueChange = data.sales.comparison?.revenue.percentage;
  const confirmedRevenueChange =
    data.sales.comparison?.confirmedRevenue.percentage;
  const confirmedSalesChange =
    data.sales.comparison?.confirmedSales.percentage;

  return (
    <>
      <View style={styles.kpiGrid}>
        <Card
          label="Ingresos totales"
          value={money(data.sales.totalRevenue)}
          icon="cash-outline"
          color={colors.green200}
          comparison={totalRevenueChange}
        />
        <Card
          label="Ingresos confirmados"
          value={money(data.sales.confirmedRevenue)}
          icon="checkmark-circle-outline"
          color={colors.green200}
          comparison={confirmedRevenueChange}
        />
        <Card
          label="Ingresos por confirmar"
          value={money(data.sales.pendingRevenue)}
          icon="hourglass-outline"
          color={colors.orange300}
        />
        <Card
          label="Ventas pendientes de confirmación"
          value={data.sales.pendingSales}
          icon="time-outline"
          color={colors.orange300}
        />
        <Card
          label="Ventas confirmadas"
          value={data.sales.confirmedSales}
          icon="checkmark-done-outline"
          color={colors.gold100}
          comparison={confirmedSalesChange}
        />
        <Card
          label="Ocupación: cupos reservados sobre capacidad"
          value={`${data.classes.occupancy}%`}
          icon="people-outline"
          color={colors.purple200}
        />
        <Card
          label="Nuevas clientas"
          value={data.clients.newClients}
          icon="person-add-outline"
          color={colors.brand200}
        />
        <Card
          label="Tasa de confirmación"
          value={`${data.sales.confirmationRate}%`}
          icon="analytics-outline"
          color={colors.orange300}
        />
      </View>

      <View style={styles.definitionBox}>
        <Ionicons
          name="information-circle-outline"
          size={rw(18)}
          color={colors.purple200}
        />
        <CustomText size="xs" color="grey100" style={styles.grow}>
          La ocupación compara las reservas vigentes con la capacidad total
          ofrecida en todas las clases del periodo seleccionado.
        </CustomText>
      </View>

      <Panel
        title="Evolución acumulada de ingresos totales"
        icon="analytics-outline"
      >
        <MiniBars
          series={data.salesSeries}
          revenueKey="cumulativeTotalRevenue"
        />
      </Panel>

      <View style={styles.columns}>
        <View style={styles.column}>
          <Panel title="Planes vendidos confirmados" icon="trophy-outline">
            {data.topPlans.length ? (
              data.topPlans.map((plan) => (
                <ProgressRow
                  key={`${plan.planId}-${plan.planName}`}
                  title={plan.planName}
                  subtitle={`${money(plan.confirmedRevenue)} en ingresos confirmados`}
                  value={plan.confirmedSales}
                  maximum={data.topPlans[0]?.confirmedSales || 1}
                  trailing={`${plan.confirmedSales} ventas`}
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
              data.loyalClients.map((client) => (
                <ProgressRow
                  key={client.userId}
                  title={`${client.name} ${client.lastname}`}
                  subtitle={`${client.bookings} reservas en el periodo`}
                  value={client.attended}
                  maximum={data.loyalClients[0]?.attended || 1}
                  trailing={`${client.attended} asistencias`}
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
}

export function StatisticsSalesSection({ data, detail }: SectionProps) {
  const plans = detail?.byPlan?.plans ?? [];
  const confirmedPlans = plans.filter((plan) => plan.confirmedSales > 0);
  const pendingPlans = plans
    .filter((plan) => plan.pendingSales > 0)
    .sort((left, right) => right.pendingSales - left.pendingSales);
  const series = detail?.timeseries?.series ?? [];

  return (
    <>
      <View style={styles.kpiGrid}>
        <Card
          label="Ingresos totales"
          value={money(data.sales.totalRevenue)}
          icon="receipt-outline"
          color={colors.blue200}
        />
        <Card
          label="Ingresos confirmados"
          value={money(data.sales.confirmedRevenue)}
          icon="checkmark-circle-outline"
          color={colors.green200}
        />
        <Card
          label="Ingresos por confirmar"
          value={money(data.sales.pendingRevenue)}
          icon="hourglass-outline"
          color={colors.orange300}
        />
        <Card
          label="Ventas confirmadas"
          value={data.sales.confirmedSales}
          icon="checkmark-done-outline"
          color={colors.gold100}
        />
        <Card
          label="Ventas pendientes de confirmación"
          value={data.sales.pendingSales}
          icon="hourglass-outline"
          color={colors.orange300}
        />
        <Card
          label="Tasa de confirmación"
          value={`${data.sales.confirmationRate}%`}
          icon="analytics-outline"
          color={colors.purple200}
        />
      </View>
      <Panel
        title="Evolución acumulada de ingresos totales"
        icon="bar-chart-outline"
      >
        <MiniBars series={series} revenueKey="cumulativeTotalRevenue" />
      </Panel>
      <Panel
        title="Evolución acumulada de ingresos confirmados"
        icon="checkmark-circle-outline"
      >
        <MiniBars
          series={series}
          revenueKey="cumulativeConfirmedRevenue"
          emptyMessage="No hubo ingresos confirmados en el periodo seleccionado."
        />
      </Panel>
      <Panel
        title="Evolución acumulada de ingresos por confirmar"
        icon="hourglass-outline"
      >
        <MiniBars
          series={series}
          revenueKey="cumulativePendingRevenue"
          emptyMessage="No tuviste ventas pendientes de confirmación en este periodo."
        />
      </Panel>
      <Panel title="Ventas confirmadas por plan" icon="card-outline">
        {confirmedPlans.length ? (
          confirmedPlans.map((plan) => (
            <ProgressRow
              key={`${plan.planId}-${plan.planName}`}
              title={plan.planName}
              subtitle={`${money(plan.confirmedRevenue)} en ingresos confirmados`}
              value={plan.confirmedSales}
              maximum={confirmedPlans[0]?.confirmedSales || 1}
              trailing={`${plan.confirmedSales} ventas`}
              color={colors.green200}
            />
          ))
        ) : (
          <Empty />
        )}
      </Panel>
      <Panel title="Ventas pendientes por plan" icon="hourglass-outline">
        {pendingPlans.length ? (
          pendingPlans.map((plan) => (
            <ProgressRow
              key={`${plan.planId}-${plan.planName}`}
              title={plan.planName}
              subtitle={`${money(plan.pendingRevenue)} por confirmar`}
              value={plan.pendingSales}
              maximum={pendingPlans[0]?.pendingSales || 1}
              trailing={`${plan.pendingSales} pendientes`}
              color={colors.orange300}
            />
          ))
        ) : (
          <Empty message="No tuviste ventas pendientes de confirmación en este periodo." />
        )}
      </Panel>
    </>
  );
}

export function StatisticsPlansSection({ data, detail }: SectionProps) {
  const plans = detail?.byPlan?.plans ?? [];
  const confirmedPlans = plans.filter((plan) => plan.confirmedSales > 0);
  const pendingPlans = plans
    .filter((plan) => plan.pendingSales > 0)
    .sort((left, right) => right.pendingSales - left.pendingSales);
  const renewals = detail?.renewals;

  return (
    <>
      <View style={styles.kpiGrid}>
        <Card
          label="Planes vendidos totales"
          value={data.memberships.created}
          icon="layers-outline"
          color={colors.blue200}
        />
        <Card
          label="Planes confirmados"
          value={data.memberships.confirmed}
          icon="checkmark-circle-outline"
          color={colors.green200}
        />
        <Card
          label="Planes pendientes de confirmación"
          value={data.memberships.pending}
          icon="hourglass-outline"
          color={colors.orange300}
        />
        <Card
          label="Ingresos totales por planes"
          value={money(data.sales.totalRevenue)}
          icon="cash-outline"
          color={colors.blue200}
        />
        <Card
          label="Ingresos confirmados por planes"
          value={money(data.sales.confirmedRevenue)}
          icon="checkmark-circle-outline"
          color={colors.green200}
        />
        <Card
          label="Ingresos por confirmar"
          value={money(data.sales.pendingRevenue)}
          icon="hourglass-outline"
          color={colors.orange300}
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
      </View>
      <Panel title="Planes vendidos confirmados" icon="checkmark-circle-outline">
        {confirmedPlans.length ? (
          confirmedPlans.map((plan) => (
            <ProgressRow
              key={plan.planId}
              title={plan.planName}
              subtitle={`${money(plan.confirmedRevenue)} en ingresos confirmados`}
              value={plan.confirmedSales}
              maximum={confirmedPlans[0]?.confirmedSales || 1}
              trailing={`${plan.confirmedSales} planes`}
              color={colors.green200}
            />
          ))
        ) : (
          <Empty />
        )}
      </Panel>
      <Panel
        title="Planes pendientes de confirmación"
        icon="hourglass-outline"
      >
        {pendingPlans.length ? (
          pendingPlans.map((plan) => (
            <ProgressRow
              key={plan.planId}
              title={plan.planName}
              subtitle={`${money(plan.pendingRevenue)} por confirmar`}
              value={plan.pendingSales}
              maximum={pendingPlans[0]?.pendingSales || 1}
              trailing={`${plan.pendingSales} pendientes`}
              color={colors.orange300}
            />
          ))
        ) : (
          <Empty message="Todos los planes vendidos en este periodo están confirmados." />
        )}
      </Panel>
    </>
  );
}

function scheduleGroup(
  key: string,
  title: string,
  schedules: ScheduleOccupancyStatistics[],
  color: string,
) {
  return { key, title, schedules, color };
}

export function StatisticsClassesSection({ data, detail }: SectionProps) {
  const ranking =
    detail?.ranking && "classes" in detail.ranking
      ? detail.ranking.classes
      : ([] as ClassRankingStatistics[]);
  const weekdaySchedules = detail?.occupancy?.weekdaySchedules ?? [];
  const saturdaySchedules = detail?.occupancy?.saturdaySchedules ?? [];
  const holidaySchedules = detail?.occupancy?.holidaySchedules ?? [];
  const scheduleGroups = [
    scheduleGroup(
      "weekday",
      "Ocupación por horario · lunes a viernes",
      weekdaySchedules,
      colors.purple200,
    ),
    scheduleGroup(
      "saturday",
      "Ocupación por horario · sábados",
      saturdaySchedules,
      colors.gold100,
    ),
    ...(holidaySchedules.length
      ? [
          scheduleGroup(
            "holiday",
            "Ocupación por horario · feriados",
            holidaySchedules,
            colors.orange300,
          ),
        ]
      : []),
  ];

  return (
    <>
      <View style={styles.kpiGrid}>
        <Card label="Clases" value={data.classes.classes} icon="calendar-outline" color={colors.brand200} />
        <Card label="Reservas" value={data.classes.bookings} icon="people-outline" color={colors.blue200} />
        <Card label="Asistencias" value={data.classes.attended} icon="checkmark-circle-outline" color={colors.green200} />
        <Card label="No-show" value={data.classes.noShow} icon="close-circle-outline" color={colors.red300} />
        <Card label="Cancelación" value={`${data.classes.cancellationRate}%`} icon="return-down-back-outline" color={colors.orange300} />
        <Card label="Clases llenas" value={data.classes.fullClasses} icon="flame-outline" color={colors.purple200} />
      </View>
      <Panel title="Clases con mayor demanda" icon="trophy-outline">
        {ranking.length ? (
          ranking.map((classItem) => (
            <ProgressRow
              key={classItem.classId}
              title={`${shortDate(classItem.date)} · ${classItem.startHour.slice(0, 5)}`}
              subtitle={`${classItem.booked} reservas · ${classItem.attended} asistencias · ${classItem.cancelled} canceladas`}
              value={classItem.occupancy}
              maximum={100}
              trailing={`${classItem.occupancy}%`}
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
            group.schedules.map((item) => (
              <ProgressRow
                key={item.scheduleId}
                title={`${item.startHour.slice(0, 5)} — ${item.endHour.slice(0, 5)}`}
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
}

export function StatisticsClientsSection({ data, detail }: SectionProps) {
  const clients =
    detail?.ranking && "clients" in detail.ranking
      ? detail.ranking.clients
      : ([] as ClientRankingStatistics[]);
  const retention = detail?.retention;
  const segments = detail?.segments?.segments ?? [];

  return (
    <>
      <View style={styles.kpiGrid}>
        <Card label="Clientas acumuladas al cierre" value={data.clients.totalClients} icon="people-outline" color={colors.brand200} />
        <Card label="Compradoras" value={data.clients.buyingClients} icon="bag-check-outline" color={colors.gold100} />
        <Card label="Ventas registradas" value={data.sales.totalSales} icon="receipt-outline" color={colors.green200} />
        <Card label="Nuevas clientas" value={data.clients.newClients} icon="person-add-outline" color={colors.blue200} />
        <Card label="Ficha nutricional" value={`${data.clients.nutritionAdoption}%`} icon="nutrition-outline" color={colors.orange300} />
        <Card label="Tasa de renovación" value={`${retention?.renewalRate ?? 0}%`} icon="refresh-outline" color={colors.green200} />
        <Card label="Retención 30 días" value={`${retention?.retained30 ?? 0}%`} icon="calendar-outline" color={colors.blue200} />
        <Card label="Retención 90 días" value={`${retention?.retained90 ?? 0}%`} icon="calendar-number-outline" color={colors.purple200} />
      </View>
      <Panel title="Clientas más fieles por actividad real" icon="heart-outline">
        {clients.length ? (
          clients.map((client) => (
            <ProgressRow
              key={client.userId}
              title={`${client.name} ${client.lastname}`}
              subtitle={`${client.bookings} reservas · ${client.purchases} compras`}
              value={client.attended}
              maximum={clients[0]?.attended || 1}
              trailing={`${client.attended} asistencias`}
              color={colors.purple200}
            />
          ))
        ) : (
          <Empty />
        )}
      </Panel>
      <Panel title="Distribución por compras registradas" icon="pie-chart-outline">
        {segments.length ? (
          segments.map((segment) => (
            <View key={segment.segment} style={styles.simpleRow}>
              <CustomText size="sm" weight="semibold" color="black100">
                {segment.segment}
              </CustomText>
              <View style={styles.rightAligned}>
                <CustomText size="sm" weight="bold" color="brand200">
                  {segment.clients} clientas
                </CustomText>
                <CustomText size="xs" color="grey100">
                  {segment.sales} ventas · {money(segment.revenue)}
                </CustomText>
              </View>
            </View>
          ))
        ) : (
          <Empty />
        )}
      </Panel>
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: rw(9) },
  definitionBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: rw(8),
    padding: rw(12),
    borderRadius: borderRadius.lg,
    backgroundColor: `${colors.purple200}10`,
  },
  columns: { gap: rh(14) },
  column: { flex: 1 },
  simpleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: rw(12),
    paddingVertical: rh(7),
    borderBottomWidth: 1,
    borderBottomColor: colors.beige100,
  },
  rightAligned: { alignItems: "flex-end" },
});
