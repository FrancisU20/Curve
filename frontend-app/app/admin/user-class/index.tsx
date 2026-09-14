import React, { useState, useMemo } from 'react';
import {
  View, ScrollView, StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { AppLoading } from '@/components/common/AppLoading';
import { AttendeeListSkeleton } from '@/components/common/Skeleton';
import { ClassesListSkeleton } from '@/components/common/Skeleton';
import { AppEmptyData } from '@/components/common/AppEmptyData';
import { classService } from '@/services/class.service';
import { userClassService } from '@/services/userClass.service';
import { branchService } from '@/services/branch.service';
import { AdminSearchBar } from '@/components/admin';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { addIsoDays } from '@/components/admin/statistics/statistics.utils';
import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';
import type { Branch, ClassModel, UserClass } from '@/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtTime(t: string) { return (t ?? '').slice(0, 5); }

function toLocalDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dateSectionLabel(dateStr: string): string {
  const d      = new Date(dateStr + 'T00:00:00');
  const today  = new Date();
  const tmr    = new Date(today); tmr.setDate(today.getDate() + 1);
  if (dateStr === toLocalDate(today)) return 'Hoy';
  if (dateStr === toLocalDate(tmr))   return 'Mañana';
  const s = d.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function fullDateLabel(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  const s = d.toLocaleDateString('es-EC', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function isPast(dateStr: string, endHour: string): boolean {
  const [h, m] = (endHour ?? '00:00').split(':').map(Number);
  const d = new Date(dateStr + 'T00:00:00');
  d.setHours(h, m ?? 0);
  return d < new Date();
}

const STATUS_COLOR = { A: colors.green200, C: colors.blue200, X: colors.red300 };
const STATUS_LABEL = { A: 'Reservada',    C: 'Completada',   X: 'Cancelada' };

// ─── BranchFilterChip ─────────────────────────────────────────────────────────

function BranchFilterChip({ label, color, active, onPress }: {
  label: string; color?: string | null; active: boolean; onPress: () => void;
}) {
  const accent = color ?? colors.grey200;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[
        bfc.chip,
        { borderColor: active ? accent : colors.grey150 },
        active && { backgroundColor: accent + '15' },
      ]}
    >
      {active && <Ionicons name="checkmark-circle" size={rw(13)} color={accent} />}
      <CustomText size="xs" weight={active ? 'bold' : 'medium'} style={{ color: active ? accent : colors.grey100 }}>
        {label}
      </CustomText>
    </TouchableOpacity>
  );
}

const bfc = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: rw(5),
    borderWidth: 1.5, borderRadius: borderRadius.full,
    paddingHorizontal: rw(12), paddingVertical: rh(7),
  },
  row:  { flexDirection: 'row', gap: rw(8), paddingHorizontal: rw(16), paddingVertical: rh(10) },
  wrap: { width: '100%' },
});

// ─── ClassCard ────────────────────────────────────────────────────────────────

function ClassCard({ cls, booked, onSelect, style }: {
  cls: ClassModel; booked: number; onSelect: () => void; style?: object;
}) {
  const start    = fmtTime(cls.schedule.startHour);
  const end      = fmtTime(cls.schedule.endHour);
  const available = cls.availableClasses;
  const past     = isPast(cls.classDate.slice(0, 10), cls.schedule.endHour);
  const full     = available === 0;
  const typeColor = cls.schedule.exerciseType.color ?? colors.grey200;

  return (
    <TouchableOpacity
      style={[cc.card, past && cc.cardPast, style]}
      onPress={onSelect}
      activeOpacity={0.8}
    >
      <View style={cc.topRow}>
        <View>
          <CustomText size="xl" weight="bold" color={past ? 'grey100' : 'black100'}>{start}</CustomText>
          <CustomText size="xs" color="grey100">a {end}</CustomText>
        </View>
        <View style={[cc.typeBadge, { backgroundColor: typeColor + '18' }]}>
          <View style={[cc.dot, { backgroundColor: typeColor }]} />
          <CustomText size="xs" weight="semibold" style={{ color: typeColor }}>
            {cls.schedule.exerciseType.name}
          </CustomText>
        </View>
      </View>

      <View style={cc.divider} />

      <View style={cc.bottomRow}>
        <View style={cc.statRow}>
          <Ionicons name="people-outline" size={rw(13)} color={colors.grey100} />
          <CustomText size="sm" color="grey100">
            {booked} agendada{booked !== 1 ? 's' : ''}
          </CustomText>
        </View>
        <View style={cc.statRow}>
          <Ionicons name="person-outline" size={rw(13)} color={full ? colors.red300 : colors.grey100} />
          <CustomText size="sm" color={full ? 'red300' : 'grey100'}>
            {full ? 'Sin cupos' : `${available} disponible${available !== 1 ? 's' : ''}`}
          </CustomText>
        </View>
        <View style={cc.chevronBtn}>
          <Ionicons name="chevron-forward" size={rw(16)} color={colors.grey100} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const cc = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: rw(14),
    gap: rh(10),
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  cardPast: { opacity: 0.55 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: rw(8) },
  divider: { height: 1, backgroundColor: colors.grey50 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: rw(10) },
  statRow:  { flexDirection: 'row', alignItems: 'center', gap: rw(5) },
  dot:      { width: rw(7), height: rw(7), borderRadius: rw(4) },
  typeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: rw(5),
    paddingHorizontal: rw(8), paddingVertical: rh(4),
    borderRadius: borderRadius.full,
  },
  chevronBtn: {
    marginLeft: 'auto',
    width: rw(30), height: rw(30), borderRadius: rw(15),
    backgroundColor: colors.grey50,
    justifyContent: 'center', alignItems: 'center',
  },
});

// ─── AttendeeRow ──────────────────────────────────────────────────────────────

function AttendeeRow({ item, last, onMark, loading }: {
  item: UserClass; last: boolean;
  onMark: (status: 'ATTENDED' | 'NO_SHOW') => void;
  loading?: boolean;
}) {
  const sc = STATUS_COLOR[item.status];
  const attendanceStatus = item.attendance?.status;
  const attendanceLabel = attendanceStatus === 'ATTENDED'
    ? 'Asistió'
    : attendanceStatus === 'NO_SHOW'
      ? 'No asistió'
      : STATUS_LABEL[item.status];
  const attendanceColor = attendanceStatus === 'ATTENDED'
    ? colors.green200
    : attendanceStatus === 'NO_SHOW'
      ? colors.red300
      : sc;
  return (
    <View style={[ar.row, !last && ar.border]}>
      <View style={ar.avatar}>
        <CustomText size="xs" weight="bold" color="white100">
          {item.user.name.charAt(0)}{item.user.lastname.charAt(0)}
        </CustomText>
      </View>
      <View style={{ flex: 1, gap: rh(2) }}>
        <CustomText size="sm" weight="semibold" color="black100">
          {item.user.name} {item.user.lastname}
        </CustomText>
        <CustomText size="xs" color="grey100">CI: {item.user.dniNumber}</CustomText>
      </View>
      <View style={{ alignItems: 'flex-end', gap: rh(5) }}>
        <View style={[ar.badge, { backgroundColor: attendanceColor + '18' }]}>
          <CustomText size="xs" weight="semibold" style={{ color: attendanceColor }}>
            {attendanceLabel}
          </CustomText>
        </View>
        {item.status !== 'X' && (
          <View style={ar.attendanceActions}>
            <TouchableOpacity
              style={[ar.markButton, attendanceStatus === 'ATTENDED' && ar.markAttended]}
              onPress={() => onMark('ATTENDED')}
              disabled={loading}
            >
              <Ionicons name="checkmark" size={rw(13)} color={colors.green200} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[ar.markButton, attendanceStatus === 'NO_SHOW' && ar.markNoShow]}
              onPress={() => onMark('NO_SHOW')}
              disabled={loading}
            >
              <Ionicons name="close" size={rw(13)} color={colors.red300} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const ar = StyleSheet.create({
  row:    { flexDirection: 'row', alignItems: 'center', gap: rw(12), paddingVertical: rh(12), paddingHorizontal: rw(16) },
  border: { borderBottomWidth: 1, borderBottomColor: colors.grey50 },
  avatar: {
    width: rw(40), height: rw(40), borderRadius: rw(20),
    backgroundColor: colors.grey200,
    justifyContent: 'center', alignItems: 'center',
  },
  badge:  { paddingHorizontal: rw(10), paddingVertical: rh(4), borderRadius: borderRadius.full },
  attendanceActions: { flexDirection: 'row', gap: rw(5) },
  markButton: {
    width: rw(25), height: rw(25), borderRadius: rw(13),
    borderWidth: 1, borderColor: colors.grey50,
    justifyContent: 'center', alignItems: 'center',
  },
  markAttended: { backgroundColor: colors.green200 + '20', borderColor: colors.green200 },
  markNoShow: { backgroundColor: colors.red300 + '20', borderColor: colors.red300 },
});

// ─── ClassPickerView ──────────────────────────────────────────────────────────

function ClassPickerView({
  classes, bookedByClass, onSelect,
}: {
  classes: ClassModel[];
  bookedByClass: Record<string, number>;
  onSelect: (cls: ClassModel) => void;
}) {
  const { width } = useResponsive();
  const maxW = Math.min(width, 1600);
  const [selectedDate, setSelectedDate] = useState(toLocalDate(new Date()));

  const dayClasses = useMemo(() =>
    [...classes]
      .filter((c) => c.classDate.slice(0, 10) === selectedDate)
      .sort((a, b) => {
        // Mismo horario (ej. 06:00 Tradicional y 06:00 Aqua) siempre en el
        // mismo orden — alfabético por tipo, no el orden que devuelva la API.
        const byHour = a.schedule.startHour.localeCompare(b.schedule.startHour);
        if (byHour !== 0) return byHour;
        return a.schedule.exerciseType.name.localeCompare(b.schedule.exerciseType.name);
      }),
  [classes, selectedDate]);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[picker.list, { maxWidth: maxW, alignSelf: 'center', width: '100%' }]}
    >
      {/* Navegador de día */}
      <View style={picker.navRow}>
        <View style={picker.navLeft}>
          <View style={picker.navIcon}>
            <Ionicons name="calendar-outline" size={rw(18)} color={colors.grey100} />
          </View>
          <CustomText size="lg" weight="bold" color="black100">
            {dateSectionLabel(selectedDate)}
          </CustomText>
          <View style={picker.navSep} />
          <CustomText size="sm" color="grey100">{fullDateLabel(selectedDate)}</CustomText>
        </View>
        <View style={picker.navRight}>
          <CustomText size="sm" color="grey100">
            {dayClasses.length} clase{dayClasses.length !== 1 ? 's' : ''} programada{dayClasses.length !== 1 ? 's' : ''}
          </CustomText>
          <TouchableOpacity
            style={picker.navArrow}
            onPress={() => setSelectedDate((d) => addIsoDays(d, -1))}
            activeOpacity={0.8}
          >
            <Ionicons name="chevron-back" size={rw(16)} color={colors.grey100} />
          </TouchableOpacity>
          <TouchableOpacity
            style={picker.navArrow}
            onPress={() => setSelectedDate((d) => addIsoDays(d, 1))}
            activeOpacity={0.8}
          >
            <Ionicons name="chevron-forward" size={rw(16)} color={colors.grey100} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Grilla de clases del día */}
      {dayClasses.length === 0 ? (
        <AppEmptyData message="No hay clases programadas este día" />
      ) : (
        <View style={picker.grid}>
          {dayClasses.map((item) => (
            <ClassCard
              key={item.id}
              cls={item}
              booked={bookedByClass[item.id] ?? 0}
              onSelect={() => onSelect(item)}
              style={picker.gridCard}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const picker = StyleSheet.create({
  list: { padding: rw(16), paddingBottom: rh(32), gap: rh(16) },
  navRow: {
    flexDirection: 'row', flexWrap: 'wrap',
    alignItems: 'center', justifyContent: 'space-between',
    gap: rh(10),
  },
  navLeft: { flexDirection: 'row', alignItems: 'center', gap: rw(10), flexShrink: 1 },
  navIcon: {
    width: rw(34), height: rw(34), borderRadius: rw(17),
    backgroundColor: colors.grey50,
    justifyContent: 'center', alignItems: 'center',
  },
  navSep: { width: 1, height: rh(16), backgroundColor: colors.grey150 },
  navRight: { flexDirection: 'row', alignItems: 'center', gap: rw(10) },
  navArrow: {
    width: rw(32), height: rw(32), borderRadius: rw(16),
    backgroundColor: colors.grey50,
    justifyContent: 'center', alignItems: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rw(12) },
  gridCard: { width: '31%', minWidth: rw(220), flexGrow: 1 },
});

// ─── AttendeeView ─────────────────────────────────────────────────────────────

function AttendeeView({ cls, onBack }: { cls: ClassModel; onBack: () => void }) {
  const insets      = useSafeAreaInsets();
  const { width } = useResponsive();
  const maxW        = Math.min(width, 720);
  const [search, setSearch] = useState('');
  const queryClient = useQueryClient();
  const { show } = useSnackBar();

  const start = fmtTime(cls.schedule.startHour);
  const end   = fmtTime(cls.schedule.endHour);
  const date  = dateSectionLabel(cls.classDate.slice(0, 10));

  const { data: attendees = [], isLoading } = useQuery({
    queryKey: ['classAttendees', cls.id],
    queryFn:  () => userClassService.getAll(undefined, cls.id),
    staleTime: 0,
  });

  const attendanceMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ATTENDED' | 'NO_SHOW' }) =>
      userClassService.markAttendance(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classAttendees', cls.id] });
      queryClient.invalidateQueries({ queryKey: ['adminStatisticsOverview'] });
      queryClient.invalidateQueries({ queryKey: ['adminStatisticsDetail'] });
      show('Asistencia actualizada', 'success');
    },
    onError: (error: Error) => show(error.message, 'error'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return attendees;
    return attendees.filter((a) => {
      const name = `${a.user.name} ${a.user.lastname}`.toLowerCase();
      const dni  = (a.user.dniNumber ?? '').toLowerCase();
      return name.includes(q) || dni.includes(q);
    });
  }, [attendees, search]);

  const booked    = attendees.filter((a) => a.status !== 'X').length;
  const cancelled = attendees.filter((a) => a.status === 'X').length;

  return (
    <View style={{ flex: 1 }}>
      {/* Class header */}
      <View style={[att.header, { paddingTop: insets.top + rh(16) }]}>
        <TouchableOpacity onPress={onBack} style={att.backBtn} activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={rw(24)} color={colors.white100} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <CustomText size="xs" style={{ color: colors.grey150 }}>{date}</CustomText>
          <CustomText size="xl" weight="bold" style={{ color: colors.white100 }}>
            {start} — {end}
          </CustomText>
          <View style={att.statsRow}>
            <View style={att.statChip}>
              <Ionicons name="people-outline" size={rw(12)} color={colors.white100} />
              <CustomText size="xs" style={{ color: colors.white100 }}>{booked} agendadas</CustomText>
            </View>
            {cancelled > 0 && (
              <View style={[att.statChip, { backgroundColor: colors.red300 + '40' }]}>
                <CustomText size="xs" style={{ color: colors.white100 }}>{cancelled} canceladas</CustomText>
              </View>
            )}
            <View style={[att.statChip, { backgroundColor: colors.green200 + '30' }]}>
              <CustomText size="xs" style={{ color: colors.white100 }}>
                {cls.availableClasses} libres
              </CustomText>
            </View>
          </View>
        </View>
      </View>

      {/* Search */}
      <AdminSearchBar
        value={search}
        onChange={setSearch}
        placeholder="Buscar por nombre o cédula..."
      />

      {/* List */}
      {isLoading ? (
        <AttendeeListSkeleton />
      ) : filtered.length === 0 ? (
        <AppEmptyData message={search ? 'Sin coincidencias' : 'Nadie ha agendado esta clase'} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[att.list, { maxWidth: maxW, alignSelf: 'center', width: '100%' }]}
        >
          <View style={att.card}>
            {filtered.map((item, i) => (
              <AttendeeRow
                key={item.id}
                item={item}
                last={i === filtered.length - 1}
                loading={attendanceMutation.isPending}
                onMark={(status) => attendanceMutation.mutate({ id: item.id, status })}
              />
            ))}
          </View>
          <View style={{ height: rh(24) }} />
        </ScrollView>
      )}
    </View>
  );
}

const att = StyleSheet.create({
  header: {
    backgroundColor: colors.black200,
    paddingHorizontal: rw(16),
    paddingBottom: rh(20),
    gap: rh(8),
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  backBtn: {
    width: rw(36), height: rw(36), borderRadius: rw(18),
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center', alignItems: 'center',
    marginTop: rh(4),
  },
  statsRow: { flexDirection: 'row', gap: rw(8), marginTop: rh(6), flexWrap: 'wrap' },
  statChip: {
    flexDirection: 'row', alignItems: 'center', gap: rw(4),
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: rw(10), paddingVertical: rh(4),
    borderRadius: borderRadius.full,
  },
  list: { paddingHorizontal: rw(16) },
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
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AdminUserClassPage() {
  const insets = useSafeAreaInsets();
  const { width } = useResponsive();
  const maxW = Math.min(width, 720);

  const [selectedClass, setSelectedClass] = useState<ClassModel | null>(null);
  const [dniSearch,     setDniSearch]     = useState('');
  const [branchId,      setBranchId]      = useState<string | null>(null);

  const { data: allClasses = [], isLoading: classesLoading } = useQuery({
    queryKey: ['adminClassModels'],
    queryFn:  classService.getAll,
    staleTime: 0,
  });

  const { data: allUserClasses = [], isLoading: ucLoading } = useQuery({
    queryKey: ['adminUserClasses'],
    queryFn:  () => userClassService.getAll(),
    staleTime: 0,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['adminBranches'],
    queryFn:  branchService.getAll,
    staleTime: 5 * 60 * 1000,
  });

  const isLoading = classesLoading || ucLoading;

  const bookedByClass = useMemo(() =>
    allUserClasses.reduce<Record<string, number>>((acc, uc) => {
      if (uc.status !== 'X' && uc.classModel?.id) {
        acc[uc.classModel.id] = (acc[uc.classModel.id] ?? 0) + 1;
      }
      return acc;
    }, {}),
  [allUserClasses]);

  // Filtro por cédula: IDs de clases donde la usuaria tiene reserva
  const { classesByDni, matchedUser } = useMemo(() => {
    const q = dniSearch.trim().toLowerCase();
    if (!q) return { classesByDni: allClasses, matchedUser: null };

    const matches = allUserClasses.filter(
      (uc) => (uc.user.dniNumber ?? '').toLowerCase().includes(q),
    );
    const user = matches[0]?.user ?? null;
    const classIds = new Set(matches.map((uc) => uc.classModel?.id).filter(Boolean));
    return {
      classesByDni: allClasses.filter((c) => classIds.has(c.id)),
      matchedUser: user,
    };
  }, [dniSearch, allClasses, allUserClasses]);

  // Filtro por sucursal, compuesto con el de cédula
  const filteredClasses = useMemo(() => {
    if (!branchId) return classesByDni;
    return classesByDni.filter((c) => c.schedule.branch.id === branchId);
  }, [classesByDni, branchId]);

  if (selectedClass) {
    return (
      <View style={[styles.root, { paddingBottom: insets.bottom }]}>
        <AttendeeView cls={selectedClass} onBack={() => setSelectedClass(null)} />
      </View>
    );
  }

  const totalBooked = allUserClasses.filter((c) => c.status === 'A').length;
  const todayCount  = allClasses.filter(
    (c) => c.classDate.slice(0, 10) === toLocalDate(new Date())
  ).length;
  const isFiltering = dniSearch.trim().length > 0;

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + rh(20) }]}>
        <View style={{ gap: rh(4) }}>
          <CustomText size="xs" style={{ color: colors.grey150, letterSpacing: 0.5 }}>
            Panel de administración
          </CustomText>
          <CustomText size="xl" weight="bold" style={{ color: colors.white100 }}>
            Agenda de Clases
          </CustomText>
        </View>
        <View style={styles.headerStats}>
          <View style={styles.statPill}>
            <Ionicons name="calendar-outline" size={rw(12)} color={colors.white100} />
            <CustomText size="xs" style={{ color: colors.white100 }}>
              {allClasses.length} clases
            </CustomText>
          </View>
          <View style={[styles.statPill, { backgroundColor: colors.green200 + '30' }]}>
            <Ionicons name="people-outline" size={rw(12)} color={colors.white100} />
            <CustomText size="xs" style={{ color: colors.white100 }}>
              {totalBooked} agendadas
            </CustomText>
          </View>
          {todayCount > 0 && (
            <View style={[styles.statPill, { backgroundColor: colors.whiteAlpha25 }]}>
              <CustomText size="xs" style={{ color: colors.white100 }}>
                {todayCount} hoy
              </CustomText>
            </View>
          )}
        </View>
      </View>

      {/* Buscador por cédula */}
      <AdminSearchBar
        value={dniSearch}
        onChange={setDniSearch}
        placeholder="Buscar clases por cédula..."
      />

      {/* Filtro por sucursal */}
      {branches.length > 0 && (
        <View style={bfc.wrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={bfc.row}
          >
            <BranchFilterChip label="Todas" active={!branchId} onPress={() => setBranchId(null)} />
            {branches.map((b: Branch) => (
              <BranchFilterChip
                key={b.id}
                label={b.name}
                color={b.color}
                active={branchId === b.id}
                onPress={() => setBranchId(b.id)}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {/* Chip resultado del filtro */}
      {isFiltering && (
        <View style={styles.filterChip}>
          {matchedUser ? (
            <>
              <Ionicons name="person-circle-outline" size={rw(14)} color={colors.grey200} />
              <CustomText size="xs" weight="semibold" color="grey200">
                {matchedUser.name} {matchedUser.lastname}
              </CustomText>
              <CustomText size="xs" color="grey100">
                · {filteredClasses.length} clase{filteredClasses.length !== 1 ? 's' : ''}
              </CustomText>
            </>
          ) : (
            <>
              <Ionicons name="search-outline" size={rw(14)} color={colors.grey100} />
              <CustomText size="xs" color="grey100">Sin clases para esta cédula</CustomText>
            </>
          )}
        </View>
      )}

      {isLoading ? (
        <ClassesListSkeleton />
      ) : (
        <ClassPickerView
          classes={filteredClasses}
          bookedByClass={bookedByClass}
          onSelect={setSelectedClass}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white100 },
  header: {
    backgroundColor: colors.black200,
    paddingHorizontal: rw(20),
    paddingBottom: rh(24),
    gap: rh(14),
  },
  headerStats: {
    flexDirection: 'row', flexWrap: 'wrap', gap: rw(8),
  },
  statPill: {
    flexDirection: 'row', alignItems: 'center', gap: rw(5),
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: rw(12), paddingVertical: rh(6),
    borderRadius: borderRadius.full,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(6),
    paddingHorizontal: rw(12),
    paddingVertical: rh(6),
    marginHorizontal: rw(16),
    marginBottom: rh(4),
    backgroundColor: colors.grey50 + '80',
    borderRadius: borderRadius.full,
    alignSelf: 'flex-start',
  },
});
