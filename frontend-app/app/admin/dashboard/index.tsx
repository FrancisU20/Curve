import React from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';
import { CustomText } from '@/components/common/CustomText';
import { AppLoading } from '@/components/common/AppLoading';
import { DashboardSkeleton } from '@/components/common/Skeleton';
import { useAuthStore } from '@/stores/auth.store';
import { userPlanService } from '@/services/userPlan.service';
import { userClassService } from '@/services/userClass.service';
import { classService } from '@/services/class.service';
import { adminStatisticsService } from '@/services/adminStatistics.service';
import { performLogout } from '@/utils/logout';
import type { ClassModel, UserPlan } from '@/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function initials(name: string, lastname: string) {
  return `${name.charAt(0)}${lastname.charAt(0)}`.toUpperCase();
}

function fmtTime(t: string): string {
  return (t ?? '').slice(0, 5);
}

function toLocalDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fmtClassDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  const today    = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  if (dateStr === toLocalDate(today))    return 'Hoy';
  if (dateStr === toLocalDate(tomorrow)) return 'Mañana';
  return d.toLocaleDateString('es-EC', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Returns the inclusive current calendar-month dates in Ecuador time (UTC-5). */
function getEcuadorMonthBounds(): { from: string; to: string; label: string } {
  const ECUADOR_OFFSET_MS = 5 * 60 * 60 * 1000;
  const ecuadorNow = new Date(Date.now() - ECUADOR_OFFSET_MS);
  const year = ecuadorNow.getUTCFullYear();
  const month = ecuadorNow.getUTCMonth();

  const from = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const to = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const MONTH_NAMES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                       'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const label = `${MONTH_NAMES[month]} ${year}`;

  return { from, to, label };
}

// ─── HeroHeader ───────────────────────────────────────────────────────────────

function HeroHeader({
  adminName, estimatedRevenue, confirmedRevenue, monthLabel,
  confirmedSales, pendingSales, onLogout,
}: {
  adminName: string; estimatedRevenue: number; confirmedRevenue: number;
  monthLabel: string; confirmedSales: number; pendingSales: number;
  onLogout: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[hero.root, { paddingTop: insets.top + rh(20) }]}>
      <View style={hero.topRow}>
        <View style={{ gap: rh(4) }}>
          <CustomText size="xs" style={{ color: colors.beige200, letterSpacing: 0.5 }}>
            {new Date().toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
              .replace(/^\w/, (c) => c.toUpperCase())}
          </CustomText>
          <CustomText size="xl" weight="bold" style={{ color: colors.white100 }}>
            Hola, {adminName} 👋
          </CustomText>
        </View>
        <TouchableOpacity onPress={onLogout} style={hero.logoutBtn} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={rw(20)} color={colors.beige200} />
        </TouchableOpacity>
      </View>

      {/* Revenue + quick stats */}
      <View style={hero.revenueCard}>
        <View style={{ flex: 1, gap: rh(4) }}>
          <CustomText size="xs" style={{ color: colors.beige200, letterSpacing: 1 }}>
            INGRESOS ESTIMADOS — {monthLabel.toUpperCase()}
          </CustomText>
          <CustomText size="3xl" weight="bold" style={{ color: colors.white100 }}>
            ${estimatedRevenue.toFixed(2)}
          </CustomText>
        </View>
        <View style={hero.pillCol}>
          <View style={[hero.pill, { backgroundColor: colors.green200 + '25' }]}>
            <View style={[hero.dot, { backgroundColor: colors.green200 }]} />
            <CustomText size="xs" weight="semibold" style={{ color: colors.green200 }}>
              {confirmedSales} confirmadas · ${confirmedRevenue.toFixed(2)}
            </CustomText>
          </View>
          <View style={[hero.pill, { backgroundColor: colors.orange300 + '25' }]}>
            <View style={[hero.dot, { backgroundColor: colors.orange300 }]} />
            <CustomText size="xs" weight="semibold" style={{ color: colors.orange300 }}>
              {pendingSales} pendientes de confirmar
            </CustomText>
          </View>
        </View>
      </View>
    </View>
  );
}

const hero = StyleSheet.create({
  root: {
    backgroundColor: colors.brown400,
    paddingHorizontal: rw(20),
    paddingBottom: rh(28),
    gap: rh(20),
  },
  topRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  logoutBtn: {
    width: rw(40), height: rw(40), borderRadius: rw(20),
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center', alignItems: 'center',
  },
  revenueCard: {
    flexDirection: 'row', alignItems: 'flex-end', gap: rw(16),
  },
  pillCol: { gap: rh(8), alignItems: 'flex-end' },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    paddingHorizontal: rw(10), paddingVertical: rh(5),
    borderRadius: borderRadius.full,
  },
  dot: { width: rw(7), height: rw(7), borderRadius: rw(4) },
});

// ─── MetricCard ───────────────────────────────────────────────────────────────

function MetricCard({ label, value, icon, color }: {
  label: string; value: string | number; icon: string; color: string;
}) {
  const { isTablet } = useResponsive();
  return (
    <View style={[mc.card, { borderTopColor: color, width: isTablet ? '22%' : '47%' }]}>
      <View style={[mc.iconBg, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon as any} size={rw(18)} color={color} />
      </View>
      <CustomText size="2xl" weight="bold" color="black100">{value}</CustomText>
      <CustomText size="xs" color="grey100" numberOfLines={2}>{label}</CustomText>
    </View>
  );
}

const mc = StyleSheet.create({
  card: {
    flexGrow: 1,
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: rw(16),
    gap: rh(6),
    borderTopWidth: 3,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  iconBg: {
    width: rw(36), height: rw(36), borderRadius: rw(18),
    justifyContent: 'center', alignItems: 'center',
    marginBottom: rh(2),
  },
});

// ─── Widget (section card) ────────────────────────────────────────────────────

function Widget({ title, icon, children }: {
  title: string; icon: string; children: React.ReactNode;
}) {
  return (
    <View style={wg.card}>
      <View style={wg.header}>
        <View style={wg.iconBg}>
          <Ionicons name={icon as any} size={rw(14)} color={colors.brown200} />
        </View>
        <CustomText size="md" weight="bold" color="brown400">{title}</CustomText>
      </View>
      <View style={wg.divider} />
      <View style={wg.body}>{children}</View>
    </View>
  );
}

const wg = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: rw(10),
    paddingHorizontal: rw(16), paddingTop: rh(16), paddingBottom: rh(12),
  },
  iconBg: {
    width: rw(28), height: rw(28), borderRadius: rw(14),
    backgroundColor: colors.beige100,
    justifyContent: 'center', alignItems: 'center',
  },
  divider: { height: 1, backgroundColor: colors.beige100 },
  body:    { paddingHorizontal: rw(12), paddingVertical: rh(8), gap: rh(4) },
});

// ─── PlanRow ──────────────────────────────────────────────────────────────────

function PlanRow({ plan, last }: { plan: UserPlan; last: boolean }) {
  return (
    <View style={[pr.row, !last && pr.rowBorder]}>
      <View style={pr.avatar}>
        <CustomText size="xs" weight="bold" color="white100">
          {initials(plan.user.name, plan.user.lastname)}
        </CustomText>
      </View>
      <View style={{ flex: 1 }}>
        <CustomText size="sm" weight="semibold" color="black100" numberOfLines={1}>
          {plan.user.name} {plan.user.lastname}
        </CustomText>
        <CustomText size="xs" color="grey100" numberOfLines={1}>{plan.plan.name}</CustomText>
      </View>
      <View style={pr.priceTag}>
        <CustomText size="sm" weight="bold" style={{ color: colors.brown200 }}>
          ${plan.plan.basePrice.toFixed(0)}
        </CustomText>
      </View>
    </View>
  );
}

const pr = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: rw(12),
    paddingVertical: rh(10), paddingHorizontal: rw(4),
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.beige100 },
  avatar: {
    width: rw(38), height: rw(38), borderRadius: rw(19),
    backgroundColor: colors.brown200,
    justifyContent: 'center', alignItems: 'center',
  },
  priceTag: {
    backgroundColor: colors.beige100,
    paddingHorizontal: rw(10), paddingVertical: rh(4),
    borderRadius: borderRadius.full,
  },
});

// ─── ClassRow (ClassModel based) ──────────────────────────────────────────────

function ClassRow({ cls, booked, last }: { cls: ClassModel; booked: number; last: boolean }) {
  const dateLabel = fmtClassDate(cls.classDate.slice(0, 10));
  const isToday   = dateLabel === 'Hoy';
  const start     = fmtTime(cls.schedule.startHour);
  const end       = fmtTime(cls.schedule.endHour);
  const available = cls.availableClasses;
  const full      = available === 0;

  return (
    <View style={[cr.row, !last && cr.rowBorder]}>
      {/* Time block */}
      <View style={[cr.timeBlock, isToday && cr.timeToday]}>
        <CustomText size="xs" weight="bold" style={{ color: isToday ? colors.white100 : colors.brown200 }}>
          {start}
        </CustomText>
        <CustomText size="xs" style={{ color: isToday ? colors.white200 : colors.grey100 }}>
          {end}
        </CustomText>
      </View>

      {/* Info */}
      <View style={{ flex: 1, gap: rh(3) }}>
        <CustomText size="sm" weight="semibold" color="black100">
          {dateLabel}
        </CustomText>
        <View style={cr.statsRow}>
          <Ionicons name="people-outline" size={rw(12)} color={colors.grey100} />
          <CustomText size="xs" color="grey100">
            {booked} agendado{booked !== 1 ? 's' : ''}
          </CustomText>
          <View style={cr.dot} />
          <CustomText size="xs" color={full ? 'red300' : 'grey100'}>
            {full ? 'Lleno' : `${available} libre${available !== 1 ? 's' : ''}`}
          </CustomText>
        </View>
      </View>

      {/* Status badge */}
      {isToday ? (
        <View style={[cr.badge, { backgroundColor: colors.green200 + '18' }]}>
          <CustomText size="xs" weight="bold" style={{ color: colors.green200 }}>Hoy</CustomText>
        </View>
      ) : full ? (
        <View style={[cr.badge, { backgroundColor: colors.red300 + '15' }]}>
          <CustomText size="xs" weight="bold" style={{ color: colors.red300 }}>Lleno</CustomText>
        </View>
      ) : null}
    </View>
  );
}

const cr = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: rw(12),
    paddingVertical: rh(10), paddingHorizontal: rw(4),
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.beige100 },
  timeBlock: {
    width: rw(52), alignItems: 'center', gap: rh(1),
    backgroundColor: colors.beige100,
    borderRadius: borderRadius.md,
    paddingVertical: rh(7),
  },
  timeToday: { backgroundColor: colors.brown200 },
  statsRow:  { flexDirection: 'row', alignItems: 'center', gap: rw(5) },
  dot:       { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.beige200 },
  badge: {
    paddingHorizontal: rw(8), paddingVertical: rh(3),
    borderRadius: borderRadius.full,
  },
});

// ─── Empty ────────────────────────────────────────────────────────────────────

function EmptyItem({ message }: { message: string }) {
  return (
    <View style={{ paddingVertical: rh(16), alignItems: 'center' }}>
      <CustomText size="sm" color="grey100">{message}</CustomText>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AdminDashboardPage() {
  const router       = useRouter();
  const { user, logout } = useAuthStore();
  const { width, isTablet } = useResponsive();
  const maxW = Math.min(width, 860);
  const now  = new Date();
  const { from: monthFrom, to: monthTo, label: monthLabel } = getEcuadorMonthBounds();

  const { data: allPlans = [], isLoading: plansLoading, isError: plansError, refetch: refetchPlans } = useQuery({
    queryKey: ['adminPlans'],
    queryFn:  () => userPlanService.getAll(),
    staleTime: 30 * 1000,
  });

  const { data: allUserClasses = [], isLoading: userClassesLoading, isError: userClassesError, refetch: refetchUserClasses } = useQuery({
    queryKey: ['adminUserClasses'],
    queryFn:  () => userClassService.getAll(),
    staleTime: 30 * 1000,
  });

  const { data: allClassModels = [], isLoading: classModelsLoading, isError: classModelsError, refetch: refetchClassModels } = useQuery({
    queryKey: ['adminClassModels'],
    queryFn:  () => classService.getAll(),
    staleTime: 30 * 1000,
  });

  const { data: monthlySales, isLoading: salesLoading, isError: salesError, refetch: refetchSales } = useQuery({
    queryKey: ['adminMonthlySales', monthFrom, monthTo],
    queryFn: () => adminStatisticsService.salesSummary({
      granularity: 'month',
      from: monthFrom,
      to: monthTo,
      compare: false,
    }),
    staleTime: 30 * 1000,
  });

  const isLoading = plansLoading || userClassesLoading || classModelsLoading || salesLoading;
  const hasError  = plansError || userClassesError || classModelsError || salesError;

  const handleRetry = () => {
    refetchPlans();
    refetchUserClasses();
    refetchClassModels();
    refetchSales();
  };

  const activePlans  = allPlans.filter((p) => p.status === 'A');

  // Count booked spots per ClassModel (exclude cancelled)
  const bookedByClass = allUserClasses.reduce<Record<string, number>>((acc, uc) => {
    if (uc.status !== 'X' && uc.classModel?.id) {
      acc[uc.classModel.id] = (acc[uc.classModel.id] ?? 0) + 1;
    }
    return acc;
  }, {});

  const bookedTotal = allUserClasses.filter((c) => {
    if (c.status === 'X') return false;
    const classDate = (c.classModel?.classDate ?? '').slice(0, 10);
    return classDate >= monthFrom && classDate <= monthTo;
  }).length;
  const todayStr    = toLocalDate(now);
  const todayCount  = allClassModels.filter(
    (c) => c.classDate.slice(0, 10) === todayStr
  ).length;

  // Upcoming ClassModel entries (today + future), sorted ascending
  const upcomingClasses = allClassModels
    .filter((c) => c.classDate.slice(0, 10) >= todayStr)
    .sort((a, b) => {
      const dateA = new Date(a.classDate + 'T' + a.schedule.startHour).getTime();
      const dateB = new Date(b.classDate + 'T' + b.schedule.startHour).getTime();
      return dateA - dateB;
    })
    .slice(0, 6);

  const recentPlans = activePlans.slice(-6).reverse();

  const handleLogout = async () => {
    const handled = await performLogout();
    if (!handled) router.replace('/login');
  };

  if (hasError && !isLoading) {
    return (
      <View style={styles.root}>
        <HeroHeader
          adminName={user?.name ?? 'Admin'}
          estimatedRevenue={0}
          confirmedRevenue={0}
          monthLabel={monthLabel}
          confirmedSales={0}
          pendingSales={0}
          onLogout={handleLogout}
        />
        <View style={styles.errorContainer}>
          <Ionicons name="cloud-offline-outline" size={rw(48)} color={colors.grey100} />
          <CustomText size="md" weight="semibold" color="grey100" align="center">
            No se pudo cargar la información
          </CustomText>
          <CustomText size="sm" color="grey100" align="center">
            Verifica tu conexión e intenta de nuevo
          </CustomText>
          <TouchableOpacity style={styles.retryBtn} onPress={handleRetry} activeOpacity={0.8}>
            <CustomText size="sm" weight="semibold" color="white100">Reintentar</CustomText>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <HeroHeader
        adminName={user?.name ?? 'Admin'}
        estimatedRevenue={monthlySales?.estimatedRevenue ?? 0}
        confirmedRevenue={monthlySales?.confirmedRevenue ?? 0}
        monthLabel={monthLabel}
        confirmedSales={monthlySales?.confirmedSales ?? 0}
        pendingSales={monthlySales?.pendingSales ?? 0}
        onLogout={handleLogout}
      />

      {isLoading ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <DashboardSkeleton />
        </ScrollView>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            { maxWidth: maxW, alignSelf: 'center', width: '100%' },
          ]}
        >
          {/* Metrics grid */}
          <View style={styles.metricsGrid}>
            <MetricCard
              label="Planes estimados del mes"
              value={monthlySales?.estimatedSales ?? 0}
              icon="checkmark-circle-outline"
              color={colors.green200}
            />
            <MetricCard
              label="Planes confirmados del mes"
              value={monthlySales?.confirmedSales ?? 0}
              icon="time-outline"
              color={colors.orange300}
            />
            <MetricCard
              label="Clases reservadas"
              value={bookedTotal}
              icon="calendar-outline"
              color={colors.blue200}
            />
            <MetricCard
              label="Clases hoy"
              value={todayCount}
              icon="today-outline"
              color={colors.gold100}
            />
          </View>

          {/* Two-column widgets on tablet/web, stacked on mobile */}
          <View style={[styles.widgetsRow, isTablet && styles.widgetsRowSide]}>

            {/* Planes recientes */}
            <View style={[styles.widgetWrap, isTablet && styles.widgetHalf]}>
              <Widget title="Planes recientes" icon="card-outline">
                {recentPlans.length === 0 ? (
                  <EmptyItem message="Sin planes activos" />
                ) : (
                  recentPlans.map((p, i) => (
                    <PlanRow key={p.id} plan={p} last={i === recentPlans.length - 1} />
                  ))
                )}
              </Widget>
            </View>

            {/* Clases próximas */}
            <View style={[styles.widgetWrap, isTablet && styles.widgetHalf]}>
              <Widget title="Clases próximas" icon="calendar-outline">
                {upcomingClasses.length === 0 ? (
                  <EmptyItem message="Sin clases próximas" />
                ) : (
                  upcomingClasses.map((c, i) => (
                    <ClassRow
                      key={c.id}
                      cls={c}
                      booked={bookedByClass[c.id] ?? 0}
                      last={i === upcomingClasses.length - 1}
                    />
                  ))
                )}
              </Widget>
            </View>

          </View>

          <View style={{ height: rh(16) }} />
        </ScrollView>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root:           { flex: 1, backgroundColor: colors.white100 },
  content:        { padding: rw(16), gap: rh(16) },
  errorContainer: {
    flex: 1, justifyContent: 'center', alignItems: 'center', gap: rh(12),
    paddingHorizontal: rw(32),
  },
  retryBtn: {
    backgroundColor: colors.brown200,
    paddingHorizontal: rw(32),
    paddingVertical: rh(12),
    borderRadius: borderRadius.lg,
    marginTop: rh(4),
  },

  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rw(10),
  },

  widgetsRow:     { gap: rh(14) },
  widgetsRowSide: { flexDirection: 'row', alignItems: 'flex-start', gap: rw(14) },
  widgetWrap:     { },
  widgetHalf:     { flex: 1 },
});
