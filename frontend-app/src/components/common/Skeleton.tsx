import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet, ScrollView } from 'react-native';
import { colors, borderRadius, rw, rh } from '@/theme';

// ─── Base pulse block ─────────────────────────────────────────────────────────

interface SkeletonBlockProps {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: object;
}

export function SkeletonBlock({ width = '100%', height = rh(16), radius = borderRadius.md, style }: SkeletonBlockProps) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1,   duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, []);

  return (
    <Animated.View
      style={[{ width, height, borderRadius: radius, backgroundColor: colors.beige100 }, { opacity }, style]}
    />
  );
}

// ─── Admin: Dashboard ─────────────────────────────────────────────────────────

export function DashboardSkeleton() {
  return (
    <View style={sk.root}>
      <View style={sk.metricsGrid}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={sk.metricCard}>
            <SkeletonBlock width={rw(36)} height={rw(36)} radius={rw(18)} />
            <SkeletonBlock width="60%" height={rh(28)} />
            <SkeletonBlock width="80%" height={rh(12)} />
          </View>
        ))}
      </View>
      {[0, 1].map((w) => (
        <View key={w} style={sk.widget}>
          <SkeletonBlock width="50%" height={rh(18)} />
          <View style={sk.divider} />
          {[0, 1, 2].map((i) => (
            <View key={i} style={sk.row}>
              <SkeletonBlock width={rw(38)} height={rw(38)} radius={rw(19)} />
              <View style={{ flex: 1, gap: rh(6) }}>
                <SkeletonBlock width="70%" height={rh(13)} />
                <SkeletonBlock width="50%" height={rh(11)} />
              </View>
              <SkeletonBlock width={rw(48)} height={rh(26)} radius={borderRadius.full} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

// ─── Admin: Clients list ──────────────────────────────────────────────────────

export function ClientsListSkeleton() {
  return (
    <View style={sk.listRoot}>
      {Array.from({ length: 7 }).map((_, i) => (
        <View key={i} style={sk.card}>
          <SkeletonBlock width={rw(48)} height={rw(48)} radius={rw(24)} />
          <View style={{ flex: 1, gap: rh(6) }}>
            <SkeletonBlock width="65%" height={rh(14)} />
            <SkeletonBlock width="80%" height={rh(11)} />
            <SkeletonBlock width="40%" height={rh(11)} />
          </View>
          <View style={{ gap: rh(8), alignItems: 'flex-end' }}>
            <SkeletonBlock width={rw(60)} height={rh(20)} radius={borderRadius.full} />
            <SkeletonBlock width={rw(16)} height={rw(16)} radius={rw(8)} />
          </View>
        </View>
      ))}
    </View>
  );
}

// ─── Admin: Plans/memberships list ───────────────────────────────────────────

export function PlansListSkeleton() {
  return (
    <View style={sk.listRoot}>
      {Array.from({ length: 4 }).map((_, i) => (
        <View key={i} style={sk.card}>
          <View style={sk.row}>
            <SkeletonBlock width={rw(42)} height={rw(42)} radius={rw(21)} />
            <View style={{ flex: 1, gap: rh(6) }}>
              <SkeletonBlock width="60%" height={rh(14)} />
              <SkeletonBlock width="40%" height={rh(11)} />
            </View>
            <SkeletonBlock width={rw(72)} height={rh(22)} radius={borderRadius.full} />
          </View>
          <View style={{ flexDirection: 'row', gap: rw(12) }}>
            <View style={{ flex: 1, gap: rh(5) }}>
              <SkeletonBlock width="40%" height={rh(11)} />
              <SkeletonBlock width="75%" height={rh(14)} />
            </View>
            <View style={{ flex: 1, gap: rh(5) }}>
              <SkeletonBlock width="40%" height={rh(11)} />
              <SkeletonBlock width="90%" height={rh(14)} />
            </View>
          </View>
          <SkeletonBlock width="100%" height={rh(6)} radius={borderRadius.full} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: rw(8) }}>
            {[0, 1, 2].map((j) => (
              <SkeletonBlock key={j} width={rw(110)} height={rh(30)} radius={borderRadius.lg} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

// ─── Admin: Classes/agenda list ───────────────────────────────────────────────

export function ClassesListSkeleton() {
  return (
    <View style={sk.listRoot}>
      <SkeletonBlock width={rw(80)} height={rh(16)} style={{ marginBottom: rh(4) }} />
      {[0, 1, 2].map((i) => (
        <View key={i} style={[sk.card, sk.rowCard]}>
          <SkeletonBlock width={4} height={rh(72)} radius={0} />
          <View style={{ paddingVertical: rh(16), paddingLeft: rw(10), gap: rh(4), minWidth: rw(56) }}>
            <SkeletonBlock width={rw(46)} height={rh(20)} />
            <SkeletonBlock width={rw(36)} height={rh(11)} />
          </View>
          <View style={{ flex: 1, gap: rh(8) }}>
            <SkeletonBlock width="55%" height={rh(14)} />
            <SkeletonBlock width="70%" height={rh(11)} />
          </View>
        </View>
      ))}
      <SkeletonBlock width={rw(80)} height={rh(16)} style={{ marginTop: rh(8), marginBottom: rh(4) }} />
      {[0, 1].map((i) => (
        <View key={i + 3} style={[sk.card, sk.rowCard]}>
          <SkeletonBlock width={4} height={rh(72)} radius={0} />
          <View style={{ paddingVertical: rh(16), paddingLeft: rw(10), gap: rh(4), minWidth: rw(56) }}>
            <SkeletonBlock width={rw(46)} height={rh(20)} />
            <SkeletonBlock width={rw(36)} height={rh(11)} />
          </View>
          <View style={{ flex: 1, gap: rh(8) }}>
            <SkeletonBlock width="55%" height={rh(14)} />
            <SkeletonBlock width="70%" height={rh(11)} />
          </View>
        </View>
      ))}
    </View>
  );
}

// ─── Client: Dashboard plan status (inline) ───────────────────────────────────

export function PlanStatusSkeleton() {
  return (
    <View style={sk.planStatus}>
      <SkeletonBlock width="40%" height={rh(28)} radius={borderRadius.md} />
      <SkeletonBlock width="80%" height={rh(8)} radius={borderRadius.full} />
      <SkeletonBlock width="50%" height={rh(12)} />
    </View>
  );
}

// ─── Client: Week strip (class screen) ───────────────────────────────────────

export function WeekStripSkeleton() {
  return (
    <View style={sk.weekRow}>
      {Array.from({ length: 6 }).map((_, i) => (
        <View key={i} style={sk.weekItem}>
          <SkeletonBlock width={rw(12)} height={rh(12)} radius={borderRadius.sm} />
          <SkeletonBlock width={rw(24)} height={rh(22)} radius={borderRadius.md} />
          <SkeletonBlock width={rw(5)} height={rw(5)} radius={rw(3)} />
        </View>
      ))}
    </View>
  );
}

// ─── Client: Day summary (class screen) ──────────────────────────────────────

export function DaySummarySkeleton() {
  return (
    <View style={sk.daySummary}>
      <View style={{ flex: 1, gap: rh(6) }}>
        <SkeletonBlock width="60%" height={rh(22)} />
        <SkeletonBlock width="45%" height={rh(13)} />
      </View>
      <SkeletonBlock width={rw(44)} height={rw(44)} radius={rw(22)} />
    </View>
  );
}

// ─── Client: Class booking slots ─────────────────────────────────────────────

export function ClassSlotsSkeleton() {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={sk.listRoot}>
      {Array.from({ length: 4 }).map((_, i) => (
        <View key={i} style={[sk.card, sk.slotCard]}>
          {/* Time column */}
          <View style={sk.slotTime}>
            <SkeletonBlock width={rw(60)} height={rh(28)} />
            <SkeletonBlock width={rw(48)} height={rh(14)} />
          </View>
          <SkeletonBlock width={3} height={rh(88)} radius={0} />
          {/* Meta column */}
          <View style={{ flex: 1, padding: rw(14), gap: rh(10) }}>
            <SkeletonBlock width={rw(80)} height={rh(22)} radius={borderRadius.full} />
            <SkeletonBlock width={rw(100)} height={rh(22)} radius={borderRadius.full} />
            <SkeletonBlock width={rw(96)} height={rh(32)} radius={borderRadius.lg} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

// ─── Client: User classes list ────────────────────────────────────────────────

export function UserClassListSkeleton() {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={sk.listRoot}>
      {Array.from({ length: 5 }).map((_, i) => (
        <View key={i} style={[sk.card, { borderLeftWidth: 4, borderLeftColor: colors.beige100 }]}>
          <View style={sk.row}>
            <SkeletonBlock width={rw(48)} height={rw(48)} radius={rw(24)} />
            <View style={{ flex: 1, gap: rh(5) }}>
              <SkeletonBlock width="55%" height={rh(14)} />
              <SkeletonBlock width="40%" height={rh(11)} />
            </View>
            <SkeletonBlock width={rw(76)} height={rh(22)} radius={borderRadius.full} />
          </View>
          <View style={sk.divider} />
          <View style={sk.row}>
            <SkeletonBlock width={rw(16)} height={rw(16)} radius={rw(8)} />
            <SkeletonBlock width="45%" height={rh(14)} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

// ─── Client: Plans grid ───────────────────────────────────────────────────────

export function PlanGridSkeleton() {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: rw(16), paddingTop: rh(20) }}>
      <SkeletonBlock width="60%" height={rh(18)} style={{ alignSelf: 'center', marginBottom: rh(20) }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: rw(12), justifyContent: 'center' }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <View key={i} style={sk.planGridCard}>
            <SkeletonBlock width={rw(40)} height={rh(36)} />
            <SkeletonBlock width="60%" height={rh(11)} />
            <SkeletonBlock width="80%" height={rh(14)} />
            <View style={sk.divider} />
            <SkeletonBlock width="50%" height={rh(24)} />
            <SkeletonBlock width="40%" height={rh(11)} />
            <SkeletonBlock width="55%" height={rh(11)} />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

// ─── Client: Digital ID ───────────────────────────────────────────────────────

export function DigitalIdSkeleton() {
  return (
    <View style={sk.idRoot}>
      <View style={sk.idCard}>
        {/* Header strip */}
        <SkeletonBlock width="100%" height={rh(80)} radius={0} style={{ borderRadius: 0 }} />
        <View style={sk.idBody}>
          <SkeletonBlock width={rw(72)} height={rw(72)} radius={rw(36)} style={{ alignSelf: 'center', marginTop: -rw(36) }} />
          <SkeletonBlock width="60%" height={rh(20)} style={{ alignSelf: 'center', marginTop: rh(8) }} />
          <SkeletonBlock width="40%" height={rh(13)} style={{ alignSelf: 'center' }} />
          <View style={sk.divider} />
          {[0, 1, 2].map((i) => (
            <View key={i} style={sk.row}>
              <SkeletonBlock width="35%" height={rh(12)} />
              <SkeletonBlock width="50%" height={rh(14)} />
            </View>
          ))}
          <View style={sk.divider} />
          <SkeletonBlock width="70%" height={rh(40)} style={{ alignSelf: 'center' }} radius={borderRadius.md} />
        </View>
      </View>
      <SkeletonBlock width={rw(160)} height={rh(44)} radius={borderRadius.lg} style={{ alignSelf: 'center', marginTop: rh(16) }} />
    </View>
  );
}

// ─── Client: Payment ─────────────────────────────────────────────────────────

export function PaymentSkeleton() {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: rw(16), gap: rh(16) }}>
      {/* Plan card */}
      <View style={sk.card}>
        <SkeletonBlock width="60%" height={rh(18)} />
        <View style={sk.divider} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={sk.row}>
            <SkeletonBlock width="35%" height={rh(13)} />
            <SkeletonBlock width="50%" height={rh(14)} />
          </View>
        ))}
        <SkeletonBlock width="100%" height={rh(48)} radius={borderRadius.lg} style={{ marginTop: rh(4) }} />
      </View>
      {/* Bank info card */}
      <View style={sk.card}>
        <SkeletonBlock width="55%" height={rh(18)} />
        <View style={sk.divider} />
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={sk.row}>
            <SkeletonBlock width="30%" height={rh(13)} />
            <SkeletonBlock width="55%" height={rh(14)} />
          </View>
        ))}
      </View>
      {/* Upload button */}
      <SkeletonBlock width="100%" height={rh(52)} radius={borderRadius.lg} />
    </ScrollView>
  );
}

// ─── Client: Nutritional info ────────────────────────────────────────────────

export function NutritionalInfoSkeleton() {
  return (
    <View style={{ flex: 1 }}>
      {/* Step indicator */}
      <View style={sk.stepsRow}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={sk.stepItem}>
            <SkeletonBlock width={rw(32)} height={rw(32)} radius={rw(16)} />
            <SkeletonBlock width={rw(40)} height={rh(10)} />
          </View>
        ))}
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: rw(16), gap: rh(14) }}>
        <SkeletonBlock width="55%" height={rh(20)} />
        {Array.from({ length: 5 }).map((_, i) => (
          <View key={i} style={{ gap: rh(6) }}>
            <SkeletonBlock width="35%" height={rh(12)} />
            <SkeletonBlock width="100%" height={rh(48)} radius={borderRadius.lg} />
          </View>
        ))}
        <SkeletonBlock width="100%" height={rh(52)} radius={borderRadius.lg} style={{ marginTop: rh(8) }} />
      </ScrollView>
    </View>
  );
}

// ─── Admin: Attendees list (user-class detail) ────────────────────────────────

export function AttendeeListSkeleton() {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: rw(16) }}>
      <View style={sk.card}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View
            key={i}
            style={[
              sk.row,
              { paddingVertical: rh(12), paddingHorizontal: rw(16) },
              i < 5 && { borderBottomWidth: 1, borderBottomColor: colors.beige100 },
            ]}
          >
            <SkeletonBlock width={rw(40)} height={rw(40)} radius={rw(20)} />
            <View style={{ flex: 1, gap: rh(5) }}>
              <SkeletonBlock width="60%" height={rh(14)} />
              <SkeletonBlock width="40%" height={rh(11)} />
            </View>
            <SkeletonBlock width={rw(80)} height={rh(22)} radius={borderRadius.full} />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

// ─── Client: Nutritional info PDF view ───────────────────────────────────────

export function NutritionalPdfSkeleton() {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: rw(16), gap: rh(12) }}>
      {[4, 3, 5, 2].map((rows, s) => (
        <View key={s} style={sk.widget}>
          <SkeletonBlock width="50%" height={rh(16)} />
          <View style={sk.divider} />
          {Array.from({ length: rows }).map((_, i) => (
            <View key={i} style={sk.row}>
              <SkeletonBlock width="35%" height={rh(12)} />
              <SkeletonBlock width="50%" height={rh(14)} />
            </View>
          ))}
        </View>
      ))}
      <SkeletonBlock width="100%" height={rh(52)} radius={borderRadius.lg} />
    </ScrollView>
  );
}

// ─── Shared styles ────────────────────────────────────────────────────────────

const sk = StyleSheet.create({
  root:     { padding: rw(16), gap: rh(16) },
  listRoot: { padding: rw(16), gap: rh(10) },

  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: rw(16), gap: rh(12),
    elevation: 2, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8,
  },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: rw(14), paddingRight: rw(14), padding: 0, overflow: 'hidden' },

  row:     { flexDirection: 'row', alignItems: 'center', gap: rw(12) },
  divider: { height: 1, backgroundColor: colors.beige100 },

  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rw(10) },
  metricCard: {
    flexGrow: 1, width: '47%',
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: rw(16), gap: rh(8),
    borderTopWidth: 3, borderTopColor: colors.beige100,
    elevation: 2, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6,
  },
  widget: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: rw(16), gap: rh(10),
    elevation: 2, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8,
  },

  planStatus: {
    alignItems: 'center',
    paddingHorizontal: rw(32),
    paddingVertical: rh(16),
    gap: rh(10),
  },

  slotCard: { flexDirection: 'row', alignItems: 'stretch', padding: 0, overflow: 'hidden' },
  slotTime: {
    paddingHorizontal: rw(16), paddingVertical: rh(18),
    alignItems: 'center', justifyContent: 'center',
    gap: rh(6), minWidth: rw(96),
    backgroundColor: colors.white200,
  },

  planGridCard: {
    width: rw(155), minWidth: rw(140),
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: rw(14), alignItems: 'center', gap: rh(6),
    elevation: 2, shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6,
  },

  idRoot:  { flex: 1, padding: rw(16), alignItems: 'center' },
  idCard:  {
    width: '100%', maxWidth: 380,
    backgroundColor: colors.white, borderRadius: borderRadius.xl,
    overflow: 'hidden',
    elevation: 4, shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.10, shadowRadius: 12,
  },
  idBody:  { padding: rw(20), gap: rh(12) },

  weekRow: {
    flexDirection: 'row',
    borderBottomWidth: 1, borderBottomColor: colors.beige100,
    backgroundColor: colors.white,
  },
  weekItem: {
    flex: 1, alignItems: 'center', gap: rh(6),
    paddingVertical: rh(12), paddingHorizontal: rw(4),
  },
  daySummary: {
    flexDirection: 'row', alignItems: 'center', gap: rw(12),
    paddingHorizontal: rw(20), paddingVertical: rh(16),
    backgroundColor: colors.white,
    borderBottomWidth: 1, borderBottomColor: colors.beige100,
  },
  stepsRow: {
    flexDirection: 'row', justifyContent: 'space-around',
    paddingVertical: rh(16), paddingHorizontal: rw(16),
    borderBottomWidth: 1, borderBottomColor: colors.beige100,
    backgroundColor: colors.white,
  },
  stepItem: { alignItems: 'center', gap: rh(6) },
});
