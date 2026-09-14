import React, { useEffect, useState } from 'react';
import {
  View, ScrollView, StyleSheet, TouchableOpacity, Modal, Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, DateData, LocaleConfig } from 'react-native-calendars';

LocaleConfig.locales['es'] = {
  monthNames: ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'],
  monthNamesShort: ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'],
  dayNames: ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],
  dayNamesShort: ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'],
  today: 'Hoy',
};
LocaleConfig.defaultLocale = 'es';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { CustomAppBar } from '@/components/common/CustomAppBar';
import { AppLoading } from '@/components/common/AppLoading';
import { ClassSlotsSkeleton, WeekStripSkeleton, DaySummarySkeleton } from '@/components/common/Skeleton';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { BranchTypeSwitcher } from '@/components/common/BranchTypeSwitcher';
import { classService } from '@/services/class.service';
import { userClassService } from '@/services/userClass.service';
import { userPlanService } from '@/services/userPlan.service';
import { guardClassAccess } from '@/services/middleware';
import { useAuthStore } from '@/stores/auth.store';
import { useBranchStore } from '@/stores/branch.store';
import { borderRadius, colors, rh, rs, rw, useResponsive } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';
import { withAlpha } from '@/theme/colorMath';
import type { ClassModel } from '@/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatTime(t: string): string {
  return (t ?? '').slice(0, 5); // "06:00:00" → "06:00"
}

function parseMins(time: string): number {
  const [h, m] = (time ?? '00:00').split(':').map(Number);
  return h * 60 + (m ?? 0);
}

function durationLabel(start: string, end: string): string {
  const diff = parseMins(end) - parseMins(start);
  return diff > 0 ? `${diff} min` : '';
}

// Use LOCAL date to avoid UTC offset issues (Ecuador = UTC-5)
function toLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fmtDate(dateStr: string): string {
  // Parse as local time by appending T00:00:00 (no Z)
  const d = new Date(dateStr + 'T00:00:00');
  const s = d.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const TODAY = toLocalDate(new Date());

// Mon-Sat of the current week; if Sunday, show next week
function getWeekDays(): string[] {
  const now = new Date();
  const dow = now.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const delta = dow === 0 ? 1 : 1 - dow; // days to add to reach Monday
  const monday = new Date(now);
  monday.setDate(now.getDate() + delta);
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toLocalDate(d); // local date string, no UTC shift
  });
}

const WEEK_DAYS = getWeekDays();
const DAY_LABELS = ['L', 'M', 'M', 'J', 'V', 'S']; // Mon–Sat

// ─── WeekStrip ────────────────────────────────────────────────────────────────

function WeekStrip({ classes, selectedDate, onSelect }: {
  classes: ClassModel[]; selectedDate: string; onSelect: (d: string) => void;
}) {
  const theme = useTheme();
  const classDates = new Set(classes.map((c) => c.classDate.split('T')[0]));

  return (
    <View style={[week.row, { borderBottomColor: theme.beige100 }]}>
      {WEEK_DAYS.map((d, i) => {
        const dt      = new Date(d + 'T00:00:00');
        const isPast  = d < TODAY;
        const isToday = d === TODAY;
        const active  = d === selectedDate;
        const hasCls  = classDates.has(d);

        return (
          <TouchableOpacity
            key={d}
            style={[
              week.item,
              active && [week.itemActive, { backgroundColor: theme.brand200 }],
              isPast && week.itemPast,
            ]}
            onPress={() => !isPast && onSelect(d)}
            activeOpacity={isPast ? 1 : 0.75}
            disabled={isPast}
          >
            <CustomText
              size="xs"
              weight="semibold"
              style={{ color: active ? colors.white100 : isPast ? theme.beige200 : colors.grey100 }}
            >
              {DAY_LABELS[i]}
            </CustomText>
            <CustomText
              size="lg"
              weight="bold"
              style={{
                color: active
                  ? colors.white100
                  : isPast
                  ? theme.beige200
                  : isToday
                  ? theme.brand200
                  : colors.black100,
              }}
            >
              {dt.getDate()}
            </CustomText>
            <View style={[
              week.dot,
              hasCls && !isPast && [week.dotActive, { backgroundColor: theme.brand300 }],
              active && week.dotWhite,
            ]} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const week = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    backgroundColor: colors.white,
  },
  item: {
    flex: 1, alignItems: 'center', gap: rh(4),
    paddingVertical: rh(12), paddingHorizontal: rw(4),
  },
  itemActive:  { },
  itemPast:    { },
  dot:         { width: rw(5), height: rw(5), borderRadius: rw(3), backgroundColor: 'transparent' },
  dotActive:   { },
  dotWhite:    { backgroundColor: 'rgba(255,255,255,0.55)' },
});

// ─── DaySummary ───────────────────────────────────────────────────────────────

function DaySummary({ dateStr, count, maxW }: { dateStr: string; count: number; maxW: number }) {
  const theme = useTheme();
  return (
    <View style={[day.row, { borderBottomColor: theme.beige100, maxWidth: maxW, alignSelf: 'center', width: '100%' }]}>
      <View style={{ flex: 1 }}>
        <CustomText size="lg" weight="bold" color="brand400">{fmtDate(dateStr)}</CustomText>
        <CustomText size="xs" color="grey100">
          {count === 0
            ? 'Sin horarios disponibles'
            : `${count} horario${count !== 1 ? 's' : ''} disponible${count !== 1 ? 's' : ''}`}
        </CustomText>
      </View>
      <View style={[day.badge, { backgroundColor: theme.beige100 }]}>
        <CustomText size="xl" weight="bold" color="brand200">{count}</CustomText>
      </View>
    </View>
  );
}

const day = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: rw(12),
    paddingHorizontal: rw(20), paddingVertical: rh(16),
    backgroundColor: colors.white,
    borderBottomWidth: 1,
  },
  badge: {
    width: rw(44), height: rw(44), borderRadius: rw(22),
    justifyContent: 'center', alignItems: 'center',
  },
});

// ─── SlotCard ─────────────────────────────────────────────────────────────────

function SlotCard({ cls, onBook, isBooking }: {
  cls: ClassModel; onBook: (id: string) => void; isBooking: boolean;
}) {
  const theme = useTheme();
  const spots    = cls.availableClasses;
  const full     = spots === 0;
  const low      = spots > 0 && spots <= 3;
  const duration = durationLabel(cls.schedule.startHour, cls.schedule.endHour);

  const spotColor = full ? colors.red300 : low ? colors.orange300 : colors.green200;
  const spotLabel = full
    ? 'Lleno'
    : low
    ? `¡${spots} lugar${spots === 1 ? '' : 'es'}!`
    : `${spots} lugares`;

  const startFmt = formatTime(cls.schedule.startHour);
  const endFmt   = formatTime(cls.schedule.endHour);

  return (
    <View style={[s.card, full && s.cardFull]}>
      {/* Left: time */}
      <View style={s.timeCol}>
        <CustomText size="xl" weight="bold" color={full ? 'grey100' : 'black100'} numberOfLines={1}>
          {startFmt}
        </CustomText>
        <CustomText size="sm" color="grey100" weight="medium">a {endFmt}</CustomText>
      </View>

      {/* Accent bar */}
      <View style={[s.bar, { backgroundColor: full ? theme.beige200 : theme.brand200 }]} />

      {/* Right: meta + action */}
      <View style={s.metaCol}>
        <View style={s.topRow}>
          {!!duration && (
            <View style={[s.pill, { backgroundColor: theme.beige100 }]}>
              <Ionicons name="time-outline" size={rw(11)} color={theme.brand300} />
              <CustomText size="xs" weight="semibold" color="brand300">{duration}</CustomText>
            </View>
          )}
          {!!cls.schedule.dayCategory && cls.schedule.dayCategory.length > 1 && (
            <CustomText size="xs" color="grey100">{cls.schedule.dayCategory}</CustomText>
          )}
        </View>

        <View style={[s.spotBadge, { backgroundColor: spotColor + '18' }]}>
          <View style={[s.spotDot, { backgroundColor: spotColor }]} />
          <CustomText size="xs" weight="semibold" style={{ color: spotColor }}>
            {spotLabel}
          </CustomText>
        </View>

        {!full && (
          <TouchableOpacity
            style={[s.bookBtn, { backgroundColor: theme.brand200 }]}
            onPress={() => onBook(cls.id)}
            disabled={isBooking}
            activeOpacity={0.85}
          >
            <Ionicons name="add-circle-outline" size={rw(15)} color={colors.white100} />
            <CustomText size="xs" weight="bold" color="white100">Agendar</CustomText>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
  },
  cardFull: { opacity: 0.55 },

  timeCol: {
    paddingHorizontal: rw(16),
    paddingVertical: rh(18),
    alignItems: 'center',
    justifyContent: 'center',
    gap: rh(4),
    minWidth: rw(96),
    backgroundColor: colors.white200,
  },

  bar: { width: 3 },

  metaCol: {
    flex: 1, padding: rw(14), gap: rh(8), justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row', alignItems: 'center', gap: rw(8), flexWrap: 'wrap',
  },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: rw(4),
    paddingHorizontal: rw(8), paddingVertical: rh(3),
    borderRadius: borderRadius.full,
  },
  spotBadge: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    paddingHorizontal: rw(10), paddingVertical: rh(4),
    borderRadius: borderRadius.full,
    alignSelf: 'flex-start',
  },
  spotDot: { width: rw(6), height: rw(6), borderRadius: rw(3) },
  bookBtn: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    paddingHorizontal: rw(14), paddingVertical: rh(8),
    borderRadius: borderRadius.lg,
    alignSelf: 'flex-start',
  },
});

// ─── BookingPreConfirmModal ────────────────────────────────────────────────────
// Antes de reservar de verdad — "Agendar" ya no dispara la reserva
// directo, primero pide confirmar qué se va a agendar.

function BookingPreConfirmModal({
  cls,
  onConfirm,
  onCancel,
  loading,
}: {
  cls: ClassModel | null;
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const theme = useTheme();
  if (!cls) return null;

  const dt       = new Date(cls.classDate + 'T00:00:00');
  const dayLabel = dt.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });
  const dateStr  = dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1);
  const startFmt = formatTime(cls.schedule.startHour);
  const endFmt   = formatTime(cls.schedule.endHour);

  return (
    <Modal visible animationType="fade" transparent onRequestClose={onCancel}>
      <Pressable style={cm.overlay} onPress={onCancel}>
        <Pressable style={cm.card} onPress={() => {}}>

          <View style={[cm.iconRing, { backgroundColor: withAlpha(theme.brand200, '20') }]}>
            <View style={[cm.iconInner, { backgroundColor: theme.brand200 }]}>
              <Ionicons name="calendar-outline" size={rw(32)} color={colors.white100} />
            </View>
          </View>

          <CustomText size="xl" weight="bold" color="black100" align="center">
            ¿Confirmar reserva?
          </CustomText>
          <CustomText size="sm" color="grey100" align="center">
            Se descontará una clase de tu plan activo.
          </CustomText>

          <View style={cm.detail}>
            <View style={cm.detailRow}>
              <Ionicons name="body-outline" size={rw(16)} color={theme.brand200} />
              <CustomText size="sm" weight="semibold" color="black100">
                {cls.schedule.exerciseType.name}
              </CustomText>
            </View>
            <View style={cm.detailRow}>
              <Ionicons name="calendar-outline" size={rw(16)} color={theme.brand200} />
              <CustomText size="sm" weight="semibold" color="black100">{dateStr}</CustomText>
            </View>
            <View style={cm.detailRow}>
              <Ionicons name="time-outline" size={rw(16)} color={theme.brand200} />
              <CustomText size="sm" weight="semibold" color="black100">
                {startFmt} a {endFmt}
              </CustomText>
            </View>
          </View>

          <TouchableOpacity
            style={[cm.btnPrimary, { backgroundColor: theme.brand200 }, loading && { opacity: 0.7 }]}
            onPress={onConfirm}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Ionicons name="checkmark" size={rw(16)} color={colors.white100} />
            <CustomText size="sm" weight="bold" color="white100">
              {loading ? 'Reservando…' : 'Confirmar reserva'}
            </CustomText>
          </TouchableOpacity>

          <TouchableOpacity style={cm.btnSecondary} onPress={onCancel} disabled={loading} activeOpacity={0.8}>
            <CustomText size="sm" weight="semibold" color="brand200">Cancelar</CustomText>
          </TouchableOpacity>

        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── BookingConfirmModal ──────────────────────────────────────────────────────

function BookingConfirmModal({
  cls,
  onViewClasses,
  onClose,
}: {
  cls: ClassModel | null;
  onViewClasses: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  if (!cls) return null;

  const dt        = new Date(cls.classDate + 'T00:00:00');
  const dayLabel  = dt.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });
  const dateStr   = dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1);
  const startFmt  = formatTime(cls.schedule.startHour);
  const endFmt    = formatTime(cls.schedule.endHour);

  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={cm.overlay} onPress={onClose}>
        <Pressable style={cm.card} onPress={() => {}}>

          {/* Icon */}
          <View style={cm.iconRing}>
            <View style={cm.iconInner}>
              <Ionicons name="checkmark" size={rw(36)} color={colors.white100} />
            </View>
          </View>

          {/* Texts */}
          <CustomText size="xl" weight="bold" color="black100" align="center">
            ¡Reserva confirmada!
          </CustomText>
          <CustomText size="sm" color="grey100" align="center">
            Tu clase ha sido agendada exitosamente.
          </CustomText>

          {/* Class detail card */}
          <View style={cm.detail}>
            <View style={cm.detailRow}>
              <Ionicons name="calendar-outline" size={rw(16)} color={theme.brand200} />
              <CustomText size="sm" weight="semibold" color="black100">{dateStr}</CustomText>
            </View>
            <View style={cm.detailRow}>
              <Ionicons name="time-outline" size={rw(16)} color={theme.brand200} />
              <CustomText size="sm" weight="semibold" color="black100">
                {startFmt} a {endFmt}
              </CustomText>
            </View>
          </View>

          {/* Actions */}
          <TouchableOpacity style={[cm.btnPrimary, { backgroundColor: theme.brand200 }]} onPress={onViewClasses} activeOpacity={0.85}>
            <Ionicons name="journal-outline" size={rw(16)} color={colors.white100} />
            <CustomText size="sm" weight="bold" color="white100">Ver mis clases</CustomText>
          </TouchableOpacity>

          <TouchableOpacity style={cm.btnSecondary} onPress={onClose} activeOpacity={0.8}>
            <CustomText size="sm" weight="semibold" color="brand200">Agendar otra clase</CustomText>
          </TouchableOpacity>

        </Pressable>
      </Pressable>
    </Modal>
  );
}

const cm = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(49,48,49,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: rw(24),
  },
  card: {
    backgroundColor: colors.white100,
    borderRadius: borderRadius.xl,
    padding: rw(28),
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    gap: rh(14),
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
  },
  iconRing: {
    width: rw(88), height: rw(88), borderRadius: rw(44),
    backgroundColor: colors.green200 + '20',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: rh(4),
  },
  iconInner: {
    width: rw(68), height: rw(68), borderRadius: rw(34),
    backgroundColor: colors.green200,
    justifyContent: 'center', alignItems: 'center',
  },
  detail: {
    width: '100%',
    backgroundColor: colors.white200,
    borderRadius: borderRadius.lg,
    padding: rw(16),
    gap: rh(10),
  },
  detailRow: {
    flexDirection: 'row', alignItems: 'center', gap: rw(10),
  },
  btnPrimary: {
    width: '100%',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: rw(8),
    paddingVertical: rh(14),
    borderRadius: borderRadius.lg,
  },
  btnSecondary: {
    paddingVertical: rh(8),
  },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ClassPage() {
  const router      = useRouter();
  const insets      = useSafeAreaInsets();
  const { user }    = useAuthStore();
  const { show }    = useSnackBar();
  const queryClient = useQueryClient();
  const { width }   = useResponsive();
  const theme       = useTheme();

  // Max content width for web — center on wide screens
  const maxW = Math.min(width, 720);

  // Default selected: today if it's a weekday, else first weekday
  const defaultDate = WEEK_DAYS.find((d) => d >= TODAY) ?? WEEK_DAYS[WEEK_DAYS.length - 1];
  const [guardPassed, setGuardPassed]     = useState(false);
  const [selectedDate, setSelectedDate]   = useState(defaultDate);
  const [showCalendar, setShowCalendar]   = useState(false);
  const [confirmedClass, setConfirmedClass] = useState<ClassModel | null>(null);
  const [pendingClass, setPendingClass]     = useState<ClassModel | null>(null);

  useEffect(() => {
    if (user) guardClassAccess(user.id, router).then(setGuardPassed);
  }, [user]);

  const { data: classes = [], isLoading } = useQuery({
    queryKey: ['classes'],
    queryFn:  classService.getAll,
    enabled:  guardPassed,
  });

  // Solo se puede agendar un tipo de ejercicio cubierto por el plan activo
  // — impide ofrecer Aqua a quien solo pagó Tradicional. Un plan maestro
  // tiene una fila de consumo con exerciseType null (pool compartido: cubre
  // cualquier tipo), así que no filtra nada.
  const { data: plans = [] } = useQuery({
    queryKey: ['userPlans', user?.id],
    queryFn:  () => userPlanService.getAll(user!.id),
    enabled:  guardPassed && !!user?.id,
  });
  const activePlan = plans.find((p) => p.status === 'A');
  const hasSharedPool = activePlan?.consumption.some((c) => c.exerciseType === null) ?? false;
  const coveredTypeIds = new Set(
    activePlan?.consumption.filter((c) => c.exerciseType !== null).map((c) => c.exerciseType!.id) ?? [],
  );
  const byPlan = !activePlan || hasSharedPool
    ? classes
    : classes.filter((c) => coveredTypeIds.has(c.schedule.exerciseType.id));

  // Sucursal/tipo elegidos en el switcher — mientras el switcher no haya
  // inicializado (branches aún cargando) no se filtra por sucursal, para
  // no parpadear una lista vacía antes de tiempo.
  const { selectedBranchId, selectedExerciseTypeId } = useBranchStore();
  const bookableClasses = byPlan.filter((c) => {
    if (selectedBranchId && c.schedule.branch.id !== selectedBranchId) return false;
    if (selectedExerciseTypeId && c.schedule.exerciseType.id !== selectedExerciseTypeId) return false;
    return true;
  });

  const bookMutation = useMutation({
    mutationFn: (classId: string) =>
      userClassService.book({ userId: user!.id, classId }),
    onSuccess: (_data, classId) => {
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      queryClient.invalidateQueries({ queryKey: ['userClasses'] });
      const cls = classes.find((c) => c.id === classId) ?? null;
      setPendingClass(null);
      setConfirmedClass(cls);
    },
    onError: (e: Error) => {
      setPendingClass(null);
      show(e.message, 'error');
    },
  });

  // "Agendar" ya no reserva directo — abre el modal de confirmación; la
  // reserva solo se dispara si la clienta confirma ahí.
  const handleBook = (classId: string) => {
    const cls = bookableClasses.find((c) => c.id === classId) ?? null;
    setPendingClass(cls);
  };

  // Calendar marked dates
  const markedDates: Record<string, any> = {};
  bookableClasses.forEach((c) => {
    const d = c.classDate.split('T')[0];
    markedDates[d] = { marked: true, dotColor: c.availableClasses > 0 ? colors.green200 : colors.red300 };
  });
  if (selectedDate) {
    markedDates[selectedDate] = {
      ...(markedDates[selectedDate] ?? {}),
      selected: true, selectedColor: theme.brand200,
    };
  }

  const now = new Date();
  const classesForDay = bookableClasses
    .filter((c) => {
      if (!c.classDate.startsWith(selectedDate)) return false;
      const [year, month, day] = selectedDate.split('-').map(Number);
      const [h, m] = c.schedule.startHour.split(':').map(Number);
      const classTime = new Date(year, month - 1, day, h, m ?? 0);
      return (classTime.getTime() - now.getTime()) > 2 * 60 * 60 * 1000;
    })
    .sort((a, b) => parseMins(a.schedule.startHour) - parseMins(b.schedule.startHour));

  if (!guardPassed) return <ClassSlotsSkeleton />;

  return (
    <View style={[root.container, { paddingBottom: insets.bottom }]}>

      <BookingPreConfirmModal
        cls={pendingClass}
        onConfirm={() => pendingClass && bookMutation.mutate(pendingClass.id)}
        onCancel={() => setPendingClass(null)}
        loading={bookMutation.isPending}
      />

      <BookingConfirmModal
        cls={confirmedClass}
        onViewClasses={() => {
          setConfirmedClass(null);
          router.push('/(client)/user-class');
        }}
        onClose={() => setConfirmedClass(null)}
      />
      <CustomAppBar
        title="Agendar Clase"
        rightAction={
          <TouchableOpacity
            onPress={() => setShowCalendar((v) => !v)}
            style={[root.calBtn, { backgroundColor: theme.beige100 }]}
            activeOpacity={0.7}
          >
            <Ionicons
              name={showCalendar ? 'list-outline' : 'calendar-outline'}
              size={rw(20)}
              color={theme.brand200}
            />
          </TouchableOpacity>
        }
      />

      {!!user && <BranchTypeSwitcher user={user} variant="compact" maxWidth={maxW} />}

      {/* Full calendar or week strip */}
      {isLoading ? (
        <WeekStripSkeleton />
      ) : showCalendar ? (
        <Calendar
          onDayPress={(d: DateData) => { setSelectedDate(d.dateString); setShowCalendar(false); }}
          markedDates={markedDates}
          theme={{
            backgroundColor: colors.white100,
            calendarBackground: colors.white100,
            selectedDayBackgroundColor: theme.brand200,
            selectedDayTextColor: colors.white,
            todayTextColor: theme.brand200,
            todayBackgroundColor: theme.beige100,
            dayTextColor: colors.black100,
            textDisabledColor: theme.beige200,
            dotColor: colors.green200,
            selectedDotColor: colors.white,
            arrowColor: theme.brand200,
            monthTextColor: colors.black100,
            textMonthFontWeight: '700',
            textDayFontSize: rs(13),
            textMonthFontSize: rs(16),
            textDayHeaderFontSize: rs(11),
          }}
          style={[root.calendar, { borderBottomColor: theme.beige100 }]}
        />
      ) : (
        <WeekStrip classes={bookableClasses} selectedDate={selectedDate} onSelect={setSelectedDate} />
      )}

      {/* Day summary — only count classes with available spots */}
      {isLoading ? (
        <DaySummarySkeleton />
      ) : (
        <DaySummary
          dateStr={selectedDate}
          count={classesForDay.filter((c) => c.availableClasses > 0).length}
          maxW={maxW}
        />
      )}

      {/* Slot list */}
      {isLoading ? (
        <ClassSlotsSkeleton />
      ) : classesForDay.length === 0 ? (
        <View style={root.emptyWrap}>
          <View style={[root.emptyIcon, { backgroundColor: theme.beige100 }]}>
            <Ionicons name="calendar-outline" size={rw(32)} color={theme.beige200} />
          </View>
          <CustomText size="md" weight="semibold" color="brand400" align="center">
            Sin horarios este día
          </CustomText>
          <CustomText size="sm" color="grey100" align="center">
            Selecciona otro día para ver los horarios disponibles.
          </CustomText>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[root.list, { maxWidth: maxW, alignSelf: 'center', width: '100%' }]}
        >
          {classesForDay.map((cls) => (
            <SlotCard
              key={cls.id}
              cls={cls}
              onBook={handleBook}
              isBooking={bookMutation.isPending}
            />
          ))}
          <View style={{ height: rh(16) }} />
        </ScrollView>
      )}
    </View>
  );
}

const root = StyleSheet.create({
  container:  { flex: 1, backgroundColor: colors.white100 },
  calBtn: {
    padding: rw(6),
    borderRadius: borderRadius.md,
  },
  calendar: {
    borderBottomWidth: 1,
  },
  list: {
    padding: rw(16), gap: rh(12),
  },
  emptyWrap: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: rw(40), gap: rh(12),
  },
  emptyIcon: {
    width: rw(72), height: rw(72), borderRadius: rw(36),
    justifyContent: 'center', alignItems: 'center',
    marginBottom: rh(4),
  },
});
