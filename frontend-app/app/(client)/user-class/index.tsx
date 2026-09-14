import { borderRadius, colors, rh, rw } from '@/theme';
import { useTheme, useReservationFilter, deriveBrandPalette } from '@/theme/ThemeContext';
import { withAlpha } from '@/theme/colorMath';
import React, { useState, useCallback, useEffect } from 'react';
import {
  View, ScrollView, TouchableOpacity, StyleSheet,
  Modal, Pressable,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { CustomText } from '@/components/common/CustomText';
import { AppLoading } from '@/components/common/AppLoading';
import { UserClassListSkeleton } from '@/components/common/Skeleton';
import { AppEmptyData } from '@/components/common/AppEmptyData';
import { userClassService } from '@/services/userClass.service';
import { useAuthStore } from '@/stores/auth.store';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { useCurrentTime } from '@/hooks/useCurrentTime';
import { classInstant, formatClassDate } from '@/utils/ecuadorTime';
import type { UserClass } from '@/types';

type Tab = 'upcoming' | 'history';

const STATUS_COLOR = { A: colors.green200, C: colors.blue200, X: colors.red300 };
const STATUS_LABEL = { A: 'Reservada', C: 'Completada', X: 'Cancelada' };

// ─── Confirm Modal ────────────────────────────────────────────────────────────

function ConfirmCancelModal({
  visible,
  classDate,
  onConfirm,
  onDismiss,
  loading,
}: {
  visible: boolean;
  classDate: string;
  onConfirm: () => void;
  onDismiss: () => void;
  loading: boolean;
}) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <Pressable style={modal.overlay} onPress={onDismiss}>
        <Pressable style={modal.card} onPress={() => {}}>
          <View style={modal.iconWrap}>
            <Ionicons name="calendar-clear-outline" size={rw(28)} color={colors.red300} />
          </View>

          <CustomText size="lg" weight="bold" color="black100" align="center">
            Cancelar reserva
          </CustomText>
          <CustomText size="sm" color="grey100" align="center">
            ¿Confirmas que deseas cancelar la clase del{'\n'}
            <CustomText size="sm" weight="semibold" color="black100">{classDate}</CustomText>?
          </CustomText>
          <CustomText size="xs" color="grey100" align="center">
            Esta acción no se puede deshacer.
          </CustomText>

          <View style={modal.actions}>
            <TouchableOpacity style={[modal.btnSecondary, { borderColor: theme.beige200 }]} onPress={onDismiss} activeOpacity={0.8}>
              <CustomText size="sm" weight="semibold" color="brand200">Mantener</CustomText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[modal.btnDanger, loading && modal.btnLoading]}
              onPress={onConfirm}
              disabled={loading}
              activeOpacity={0.85}
            >
              <CustomText size="sm" weight="bold" color="white100">
                {loading ? 'Cancelando...' : 'Sí, cancelar'}
              </CustomText>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const modal = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(49,48,49,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: rw(24),
  },
  card: {
    backgroundColor: colors.white100,
    borderRadius: borderRadius.xl,
    padding: rw(24),
    width: '100%',
    maxWidth: 380,
    gap: rh(10),
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  iconWrap: {
    width: rw(56), height: rw(56), borderRadius: rw(28),
    backgroundColor: colors.red300 + '15',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: rh(4),
  },
  actions: {
    flexDirection: 'row', gap: rw(10), marginTop: rh(8), width: '100%',
  },
  btnSecondary: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: borderRadius.lg,
    paddingVertical: rh(13),
    alignItems: 'center',
  },
  btnDanger: {
    flex: 1,
    backgroundColor: colors.red300,
    borderRadius: borderRadius.lg,
    paddingVertical: rh(13),
    alignItems: 'center',
  },
  btnLoading: { opacity: 0.6 },
});

// ─── FilterChip ───────────────────────────────────────────────────────────────

// Mismo lenguaje visual que el switcher compacto de sucursal/tipo en
// "Agendar Clase" (BranchTypeSwitcher): chip con tinte suave del color
// cuando está activo + check inline, no un pill sólido invertido.
function FilterChip({
  label, color, active, onPress,
}: { label: string; color?: string | null; active: boolean; onPress: () => void }) {
  const theme = useTheme();
  const accent = color ?? theme.brand200;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[
        chip.base,
        { borderColor: active ? accent : theme.beige100 },
        active && { backgroundColor: withAlpha(accent, '14', theme.beige100) },
      ]}
    >
      {active && <Ionicons name="checkmark-circle" size={rw(14)} color={accent} />}
      <CustomText size="xs" weight={active ? 'bold' : 'medium'} color={active ? 'black100' : 'brand400'}>
        {label}
      </CustomText>
    </TouchableOpacity>
  );
}

const chip = StyleSheet.create({
  base: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    borderWidth: 1.5,
    borderRadius: borderRadius.full,
    paddingHorizontal: rw(14),
    paddingVertical: rh(8),
  },
});

// ─── ClassItem ────────────────────────────────────────────────────────────────

function ClassItem({ item, onCancel }: { item: UserClass; onCancel?: () => void }) {
  const theme = useTheme();
  if (!item.classModel) return null;

  const dayNum = Number(item.classModel.classDate.split('T')[0].slice(8, 10));
  const dayName = formatClassDate(item.classModel.classDate, { weekday: 'long' });
  const monthYear = formatClassDate(item.classModel.classDate, { month: 'long', year: 'numeric' });
  const start    = (item.classModel.schedule.startHour ?? '').slice(0, 5);
  const end      = (item.classModel.schedule.endHour   ?? '').slice(0, 5);
  const sc       = STATUS_COLOR[item.status];
  const typeColor = item.classModel.schedule.exerciseType.color ?? colors.brand200;
  const typeTheme = deriveBrandPalette(typeColor);

  return (
    <View style={[styles.card, { borderLeftColor: sc }]}>

      {/* Header: date number + name + status badge */}
      <View style={styles.cardHeader}>
        <View style={styles.dateBlock}>
          <View style={[styles.dayCircle, { backgroundColor: sc + '15' }]}>
            <CustomText size="xl" weight="bold" style={{ color: sc }}>{dayNum}</CustomText>
          </View>
          <View style={{ gap: rh(1) }}>
            <CustomText size="sm" weight="bold" color="black100">
              {dayName.charAt(0).toUpperCase() + dayName.slice(1)}
            </CustomText>
            <CustomText size="xs" color="grey100">
              {monthYear.charAt(0).toUpperCase() + monthYear.slice(1)}
            </CustomText>
          </View>
        </View>

        <View style={[styles.statusBadge, { backgroundColor: sc + '18' }]}>
          <View style={[styles.statusDot, { backgroundColor: sc }]} />
          <CustomText size="xs" weight="semibold" style={{ color: sc }}>
            {STATUS_LABEL[item.status]}
          </CustomText>
        </View>
      </View>

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: theme.beige100 }]} />

      {/* Time row */}
      <View style={styles.timeRow}>
        <Ionicons name="time-outline" size={rw(14)} color={colors.grey100} />
        <CustomText size="sm" weight="semibold" color="black100">
          {start} a {end}
        </CustomText>
      </View>

      {/* Sucursal + tipo — relevante ahora que una clienta puede tener
          reservas en más de una sucursal */}
      <View style={styles.placeRow}>
        <View style={styles.placeBadge}>
          <Ionicons name="location-outline" size={rw(11)} color={colors.grey100} />
          <CustomText size="xs" color="grey100">{item.classModel.schedule.branch.name}</CustomText>
        </View>
        <View style={[styles.placeBadge, { backgroundColor: withAlpha(typeColor, '18', colors.grey50), borderColor: typeColor, borderWidth: 1 }]}>
          <View style={[styles.statusDot, { backgroundColor: typeColor, width: rw(6), height: rw(6) }]} />
          <CustomText size="xs" weight="semibold" style={{ color: typeTheme.brand400 }}>{item.classModel.schedule.exerciseType.name}</CustomText>
        </View>
      </View>

      {/* Cancel */}
      {item.status === 'A' && onCancel && (
        <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} activeOpacity={0.8}>
          <Ionicons name="close-circle-outline" size={rw(14)} color={colors.red300} />
          <CustomText size="xs" weight="semibold" color="red300">Cancelar reserva</CustomText>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function UserClassPage() {
  const { user } = useAuthStore();
  const { show } = useSnackBar();
  const theme = useTheme();
  const { branch: filteredBranch, selectBranch: setFilteredBranch } = useReservationFilter();
  const filterBranchId = filteredBranch?.id ?? null;
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('upcoming');
  const [cancelTarget, setCancelTarget] = useState<UserClass | null>(null);

  const { data: classes, isLoading, refetch } = useQuery({
    queryKey: ['userClasses', user?.id],
    queryFn: () => userClassService.getAll(user?.id),
    enabled: !!user?.id,
    staleTime: 0,
  });

  useFocusEffect(
    useCallback(() => { if (user?.id) refetch(); }, [user?.id, refetch])
  );

  const cancelMutation = useMutation({
    mutationFn: (id: string) => userClassService.cancel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userClasses'] });
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      queryClient.invalidateQueries({ queryKey: ['branchSummary'] });
      queryClient.invalidateQueries({ queryKey: ['userPlans'] });
      show('Reserva cancelada exitosamente', 'success');
      setCancelTarget(null);
    },
    onError: (e: Error) => {
      show(e.message, 'error');
      setCancelTarget(null);
    },
  });

  const now = useCurrentTime();
  const valid    = (classes ?? []).filter((c) => !!c.classModel);
  const classStart = (c: UserClass) => {
    const date = c.classModel.classDate.split('T')[0];
    const time = (c.classModel.schedule.startHour ?? '00:00').slice(0, 5);
    return classInstant(date, time);
  };
  const upcoming = valid.filter((c) => c.status === 'A' && classStart(c) >= now);
  const history  = valid.filter((c) => c.status !== 'A' || classStart(c) < now);
  const byTab = tab === 'upcoming' ? upcoming : history;

  // Filtro de sucursal — con "Todas" por defecto (una clienta puede tener
  // reservas en más de una sucursal y no debe perder ninguna de vista). Sin
  // filtro de tipo aparte: hoy cada sucursal ofrece un único tipo, así que
  // elegir sucursal ya determina el tipo (Galo Plaza = Tradicional, Triana
  // = Aqua) — un segundo filtro era redundante. Las opciones salen de sus
  // propias reservas, no del catálogo, así no aparecen sucursales donde
  // nunca reservó.
  const uniqueBy = <T extends { id: string }>(items: T[]): T[] => {
    const map = new Map<string, T>();
    items.forEach((item) => map.set(item.id, item));
    return Array.from(map.values());
  };
  const branchOptions = uniqueBy(valid.map((c) => c.classModel.schedule.branch));
  const setFilterBranchId = (id: string | null) => {
    const branch = branchOptions.find((b) => b.id === id);
    const types = uniqueBy(valid.filter((c) => c.classModel.schedule.branch.id === id)
      .map((c) => c.classModel.schedule.exerciseType));
    setFilteredBranch(branch ? {
      id: branch.id,
      color: branch.color,
      typeColor: types.length === 1 ? types[0].color : null,
    } : null);
  };

  const displayed = byTab.filter((c) => {
    if (filterBranchId && c.classModel.schedule.branch.id !== filterBranchId) return false;
    return true;
  });

  const cancelDateLabel = cancelTarget?.classModel
    ? formatClassDate(cancelTarget.classModel.classDate, {
        weekday: 'long', day: 'numeric', month: 'long',
      })
    : '';

  return (
    <ScreenHeader title="Clases Agendadas" subtitle="Tu historial de clases" icon="calendar-outline">

      {/* Confirmation modal */}
      <ConfirmCancelModal
        visible={!!cancelTarget}
        classDate={cancelDateLabel}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
        onDismiss={() => setCancelTarget(null)}
        loading={cancelMutation.isPending}
      />

      {/* Tabs */}
      <View style={[styles.tabs, { borderBottomColor: theme.beige100 }]}>
        {(['upcoming', 'history'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tabBtn, tab === t && [styles.tabActive, { borderBottomColor: theme.brand200 }]]}
            onPress={() => setTab(t)}
          >
            <CustomText
              size="sm"
              weight={tab === t ? 'semibold' : 'normal'}
              color={tab === t ? 'brand200' : 'grey100'}
            >
              {t === 'upcoming' ? 'Próximas' : 'Historial'}
            </CustomText>
          </TouchableOpacity>
        ))}
      </View>

      {/* Filtro de sucursal — solo si hay más de una opción real */}
      {branchOptions.length > 1 && (
        <View style={styles.filters}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.filterRow, styles.filterRowCenter]}>
            <FilterChip label="Todas" active={!filterBranchId} onPress={() => setFilterBranchId(null)} />
            {branchOptions.map((b) => (
              <FilterChip
                key={b.id}
                label={b.name}
                color={b.color ?? colors.brand200}
                active={filterBranchId === b.id}
                onPress={() => setFilterBranchId(b.id)}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {isLoading ? (
        <UserClassListSkeleton />
      ) : displayed.length === 0 ? (
        <AppEmptyData message={tab === 'upcoming' ? 'No tienes clases próximas' : 'No hay historial'} />
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {displayed.map((cls) => (
            <ClassItem
              key={cls.id}
              item={cls}
              onCancel={cls.status === 'A' ? () => setCancelTarget(cls) : undefined}
            />
          ))}
        </ScrollView>
      )}
    </ScreenHeader>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  tabs:      { flexDirection: 'row', borderBottomWidth: 1 },
  tabBtn:    { flex: 1, paddingVertical: rh(14), alignItems: 'center' },
  tabActive: { borderBottomWidth: 2 },
  filters:   { gap: rh(8), paddingHorizontal: rw(16), paddingTop: rh(12) },
  filterRow: { gap: rw(8), paddingRight: rw(16) },
  filterRowCenter: { flexGrow: 1, justifyContent: 'center' },
  list:      { padding: rw(16), gap: rh(12), paddingBottom: rh(24) },

  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: rw(16),
    gap: rh(12),
    borderLeftWidth: 4,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
  },

  cardHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateBlock:   { flexDirection: 'row', alignItems: 'center', gap: rw(12) },
  dayCircle: {
    width: rw(48), height: rw(48), borderRadius: rw(24),
    justifyContent: 'center', alignItems: 'center',
  },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: rw(5),
    paddingHorizontal: rw(10), paddingVertical: rh(4),
    borderRadius: borderRadius.full,
  },
  statusDot: { width: rw(6), height: rw(6), borderRadius: rw(3) },

  divider: { height: 1 },

  timeRow: { flexDirection: 'row', alignItems: 'center', gap: rw(6) },
  placeRow: { flexDirection: 'row', gap: rw(12) },
  placeBadge: { flexDirection: 'row', alignItems: 'center', gap: rw(5) },

  cancelBtn: {
    flexDirection: 'row', alignItems: 'center', gap: rw(5),
    alignSelf: 'flex-end',
    paddingVertical: rh(7), paddingHorizontal: rw(14),
    borderRadius: borderRadius.lg,
    borderWidth: 1, borderColor: colors.red300 + '35',
    backgroundColor: colors.red300 + '08',
  },
});
