import { useState } from 'react';
import { View, Modal, TouchableOpacity, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from './CustomText';
import { colors, borderRadius, rh, rw } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Props {
  label?: string;
  value: string;          // YYYY-MM-DD
  onChange: (iso: string) => void;
  error?: string;
  maxDate?: Date;
  minDate?: Date;
  precision?: Mode;
  /** Solo el ícono de calendario, sin campo de texto ni label — para barras compactas. */
  compact?: boolean;
}

type Mode = 'day' | 'month' | 'year';

// ─── Constants ────────────────────────────────────────────────────────────────

const MONTHS = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre',
];
const MONTHS_SHORT = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const DAYS = ['L','M','M','J','V','S','D'];
const YEARS_PER_PAGE = 12; // 3 rows × 4 cols

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toISO(d: Date): string {
  const y   = d.getFullYear();
  const m   = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fromISO(iso: string): Date | null {
  if (!iso) return null;
  const d = new Date(iso + 'T12:00:00');
  return isNaN(d.getTime()) ? null : d;
}

function formatDisplay(iso: string, precision: Mode): string {
  const d = fromISO(iso);
  if (!d) return '';
  if (precision === 'year') return String(d.getFullYear());
  if (precision === 'month') return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const day = String(d.getDate()).padStart(2, '0');
  const mon = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}/${mon}/${d.getFullYear()}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

// Monday=0 … Sunday=6
function firstDayOffset(year: number, month: number): number {
  const dow = new Date(year, month, 1).getDay();
  return dow === 0 ? 6 : dow - 1;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() &&
         a.getMonth()    === b.getMonth()    &&
         a.getDate()     === b.getDate();
}

function yearPageStart(year: number): number {
  // Align to a multiple of YEARS_PER_PAGE so pages are stable
  return Math.floor(year / YEARS_PER_PAGE) * YEARS_PER_PAGE;
}

// ─── Day grid ─────────────────────────────────────────────────────────────────

function DayGrid({
  year, month, selected, maxDate, minDate, onSelect,
}: {
  year: number; month: number; selected: Date | null;
  maxDate?: Date; minDate?: Date; onSelect: (d: Date) => void;
}) {
  const theme  = useTheme();
  const today  = new Date();
  const total  = daysInMonth(year, month);
  const offset = firstDayOffset(year, month);
  const cells: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  return (
    <View style={day.wrap}>
      {/* Day-of-week headers */}
      <View style={day.row}>
        {DAYS.map((d, i) => (
          <View key={i} style={day.cell}>
            <CustomText size="xs" weight="semibold" color="brand300" align="center">{d}</CustomText>
          </View>
        ))}
      </View>

      {rows.map((row, ri) => (
        <View key={ri} style={day.row}>
          {row.map((num, ci) => {
            if (num === null) return <View key={ci} style={day.cell} />;
            const date       = new Date(year, month, num);
            const isSelected = !!selected && sameDay(date, selected);
            const isToday    = sameDay(date, today);
            const disabled   = (!!maxDate && date > maxDate) || (!!minDate && date < minDate);

            return (
              <TouchableOpacity
                key={ci}
                style={[day.cell, isSelected && [day.selectedCell, { backgroundColor: theme.brand200 }]]}
                onPress={() => !disabled && onSelect(date)}
                activeOpacity={0.7}
                disabled={disabled}
              >
                <CustomText
                  size="sm"
                  weight={isSelected ? 'semibold' : 'normal'}
                  color={isSelected ? 'white100' : disabled ? 'beige100' : isToday ? 'brand200' : 'black100'}
                  align="center"
                >
                  {num}
                </CustomText>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const day = StyleSheet.create({
  wrap: { gap: rh(2) },
  row:  { flexDirection: 'row' },
  cell: {
    flex: 1, aspectRatio: 1,
    alignItems: 'center', justifyContent: 'center',
    borderRadius: borderRadius.full,
  },
  selectedCell: {},
});
// ─── Month grid ───────────────────────────────────────────────────────────────

function MonthGrid({
  year, selectedMonth, maxDate, minDate, onSelect,
}: {
  year: number; selectedMonth: number;
  maxDate?: Date; minDate?: Date; onSelect: (m: number) => void;
}) {
  const theme = useTheme();
  const rows = [0, 3, 6, 9].map((start) => [start, start + 1, start + 2]);

  return (
    <View style={{ gap: rh(8) }}>
      {rows.map((row, ri) => (
        <View key={ri} style={{ flexDirection: 'row', gap: rw(8) }}>
          {row.map((m) => {
            const isSelected = m === selectedMonth;
            const firstDay   = new Date(year, m, 1);
            const lastDay    = new Date(year, m + 1, 0);
            const disabled   = (!!maxDate && firstDay > maxDate) ||
                               (!!minDate && lastDay < minDate);
            return (
              <TouchableOpacity
                key={m}
                style={[mth.cell, { backgroundColor: theme.beige100 }, isSelected && [mth.selectedCell, { backgroundColor: theme.brand200 }], disabled && mth.disabledCell]}
                onPress={() => !disabled && onSelect(m)}
                activeOpacity={0.7}
                disabled={disabled}
              >
                <CustomText
                  size="sm"
                  weight={isSelected ? 'semibold' : 'normal'}
                  color={isSelected ? 'white100' : disabled ? 'beige100' : 'black100'}
                  align="center"
                >
                  {MONTHS_SHORT[m]}
                </CustomText>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const mth = StyleSheet.create({
  cell: {
    flex: 1, paddingVertical: rh(12),
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  selectedCell:  {},
  disabledCell:  { opacity: 0.4 },
});

// ─── Year grid ────────────────────────────────────────────────────────────────

function YearGrid({
  selectedYear, pageStart, maxDate, minDate, onSelect,
}: {
  selectedYear: number; pageStart: number;
  maxDate?: Date; minDate?: Date; onSelect: (y: number) => void;
}) {
  const theme = useTheme();
  const years = Array.from({ length: YEARS_PER_PAGE }, (_, i) => pageStart + i);
  const rows  = [0, 4, 8].map((s) => years.slice(s, s + 4));

  return (
    <View style={{ gap: rh(8) }}>
      {rows.map((row, ri) => (
        <View key={ri} style={{ flexDirection: 'row', gap: rw(8) }}>
          {row.map((y) => {
            const isSelected = y === selectedYear;
            const disabled   = (!!maxDate && y > maxDate.getFullYear()) ||
                               (!!minDate && y < minDate.getFullYear());
            return (
              <TouchableOpacity
                key={y}
                style={[yr.cell, { backgroundColor: theme.beige100 }, isSelected && [yr.selectedCell, { backgroundColor: theme.brand200 }], disabled && yr.disabledCell]}
                onPress={() => !disabled && onSelect(y)}
                activeOpacity={0.7}
                disabled={disabled}
              >
                <CustomText
                  size="sm"
                  weight={isSelected ? 'semibold' : 'normal'}
                  color={isSelected ? 'white100' : disabled ? 'beige100' : 'black100'}
                  align="center"
                >
                  {y}
                </CustomText>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const yr = StyleSheet.create({
  cell: {
    flex: 1, paddingVertical: rh(12),
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  selectedCell: {},
  disabledCell: { opacity: 0.4 },
});

// ─── Main component ───────────────────────────────────────────────────────────

export function DatePickerField({ label, value, onChange, error, maxDate, minDate, precision = 'day', compact = false }: Props) {
  const theme    = useTheme();
  const parsed   = fromISO(value);
  const initDate = parsed ?? maxDate ?? new Date();

  const [open,      setOpen]   = useState(false);
  const [mode,      setMode]   = useState<Mode>(precision);
  const [viewYear,  setYear]   = useState(initDate.getFullYear());
  const [viewMonth, setMonth]  = useState(initDate.getMonth());
  const [yearPage,  setYearPage] = useState(yearPageStart(initDate.getFullYear()));
  const [draft,     setDraft]  = useState<Date | null>(parsed);

  const openModal = () => {
    const base = fromISO(value) ?? maxDate ?? new Date();
    setYear(base.getFullYear());
    setMonth(base.getMonth());
    setYearPage(yearPageStart(base.getFullYear()));
    setDraft(fromISO(value));
    setMode(precision);
    setOpen(true);
  };

  const confirm = () => {
    if (draft) onChange(toISO(draft));
    setOpen(false);
  };

  // ── Navigation helpers ──────────────────────────────────────────────────────

  const goPrevMonth = () => {
    if (viewMonth === 0) { setYear(y => y - 1); setMonth(11); }
    else setMonth(m => m - 1);
  };
  const goNextMonth = () => {
    if (viewMonth === 11) { setYear(y => y + 1); setMonth(0); }
    else setMonth(m => m + 1);
  };

  const canPrevMonth = !minDate ||
    new Date(viewYear, viewMonth - 1, 1) >= new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  const canNextMonth = !maxDate ||
    new Date(viewYear, viewMonth + 1, 1) <= new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);

  const canPrevYearPage = !minDate || yearPage > minDate.getFullYear();
  const canNextYearPage = !maxDate || yearPage + YEARS_PER_PAGE <= maxDate.getFullYear();

  // ── Header ──────────────────────────────────────────────────────────────────

  const renderHeader = () => {
    if (mode === 'day') {
      return (
        <View style={s.header}>
          <TouchableOpacity onPress={goPrevMonth} disabled={!canPrevMonth} style={s.navBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="chevron-back" size={rw(20)}
              color={canPrevMonth ? theme.brand200 : theme.beige100} />
          </TouchableOpacity>

          <TouchableOpacity style={s.headerTitle} onPress={() => setMode('month')} activeOpacity={0.7}>
            <CustomText size="md" weight="semibold" color="black100" align="center">
              {MONTHS[viewMonth]} {viewYear}
            </CustomText>
            <Ionicons name="chevron-down" size={rw(14)} color={theme.brand300} style={{ marginLeft: rw(4) }} />
          </TouchableOpacity>

          <TouchableOpacity onPress={goNextMonth} disabled={!canNextMonth} style={s.navBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="chevron-forward" size={rw(20)}
              color={canNextMonth ? theme.brand200 : theme.beige100} />
          </TouchableOpacity>
        </View>
      );
    }

    if (mode === 'month') {
      return (
        <View style={s.header}>
          <TouchableOpacity style={s.headerTitle} onPress={() => setMode('year')} activeOpacity={0.7}>
            <CustomText size="md" weight="semibold" color="black100" align="center">
              {viewYear}
            </CustomText>
            <Ionicons name="chevron-down" size={rw(14)} color={theme.brand300} style={{ marginLeft: rw(4) }} />
          </TouchableOpacity>
        </View>
      );
    }

    // year mode
    return (
      <View style={s.header}>
        <TouchableOpacity onPress={() => { if (canPrevYearPage) setYearPage(p => p - YEARS_PER_PAGE); }}
          disabled={!canPrevYearPage} style={s.navBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="chevron-back" size={rw(20)}
            color={canPrevYearPage ? theme.brand200 : theme.beige100} />
        </TouchableOpacity>

        <View style={s.headerTitle}>
          <CustomText size="md" weight="semibold" color="black100" align="center">
            {yearPage} – {yearPage + YEARS_PER_PAGE - 1}
          </CustomText>
        </View>

        <TouchableOpacity onPress={() => { if (canNextYearPage) setYearPage(p => p + YEARS_PER_PAGE); }}
          disabled={!canNextYearPage} style={s.navBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="chevron-forward" size={rw(20)}
            color={canNextYearPage ? theme.brand200 : theme.beige100} />
        </TouchableOpacity>
      </View>
    );
  };

  // ── Body ────────────────────────────────────────────────────────────────────

  const renderBody = () => {
    if (mode === 'day') {
      return (
        <DayGrid
          year={viewYear} month={viewMonth}
          selected={draft} maxDate={maxDate} minDate={minDate}
          onSelect={(d) => setDraft(d)}
        />
      );
    }
    if (mode === 'month') {
      return (
        <MonthGrid
          year={viewYear} selectedMonth={viewMonth}
          maxDate={maxDate} minDate={minDate}
          onSelect={(m) => {
            setMonth(m);
            if (precision === 'month') setDraft(new Date(viewYear, m, 1));
            else setMode('day');
          }}
        />
      );
    }
    return (
      <YearGrid
        selectedYear={viewYear} pageStart={yearPage}
        maxDate={maxDate} minDate={minDate}
        onSelect={(y) => {
          setYear(y);
          setYearPage(yearPageStart(y));
          if (precision === 'year') setDraft(new Date(y, 0, 1));
          else setMode('month');
        }}
      />
    );
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  if (compact) {
    return (
      <>
        <TouchableOpacity
          style={[s.compactField, { borderColor: theme.beige100 }]}
          onPress={openModal}
          activeOpacity={0.8}
          accessibilityLabel={label ?? 'Seleccionar fecha'}
        >
          <Ionicons name="calendar-outline" size={rw(20)} color={theme.brand200} />
        </TouchableOpacity>
        {renderModal()}
      </>
    );
  }

  return (
    <View style={s.container}>
      {!!label && (
        <CustomText size="sm" weight="medium" color="brand300" style={s.label}>{label}</CustomText>
      )}

      <TouchableOpacity
        style={[s.field, !!error ? s.fieldError : { borderColor: theme.beige100 }]}
        onPress={openModal}
        activeOpacity={0.8}
      >
        <CustomText size="base" color={value ? 'black100' : 'grey100'} style={s.fieldText}>
          {value
            ? formatDisplay(value, precision)
            : precision === 'year'
              ? 'AAAA'
              : precision === 'month'
                ? 'Mes / AAAA'
                : 'DD/MM/AAAA'}
        </CustomText>
        <Ionicons name="calendar-outline" size={rw(18)} color={theme.brand200} />
      </TouchableOpacity>

      {!!error && (
        <CustomText size="xs" color="red300" style={s.errorText}>{error}</CustomText>
      )}
      {renderModal()}
    </View>
  );

  function renderModal() {
    return (

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.overlay} onPress={() => setOpen(false)}>
          <Pressable style={s.card} onPress={() => {}}>

            {renderHeader()}
            <View style={[s.divider, { backgroundColor: theme.beige100 }]} />
            {renderBody()}
            <View style={[s.divider, { backgroundColor: theme.beige100 }]} />

            <View style={s.footer}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setOpen(false)} activeOpacity={0.7}>
                <CustomText size="sm" color="grey100">Cancelar</CustomText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.confirmBtn, { backgroundColor: theme.brand200 }, !draft && { backgroundColor: theme.beige100 }]}
                onPress={confirm} disabled={!draft} activeOpacity={0.85}
              >
                <CustomText size="sm" weight="semibold" color="white100">Confirmar</CustomText>
              </TouchableOpacity>
            </View>

          </Pressable>
        </Pressable>
      </Modal>
    );
  }
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { gap: rh(4) },
  label:     { marginBottom: rh(2) },

  field: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderRadius: borderRadius.md,
    paddingHorizontal: rw(14), backgroundColor: colors.white, minHeight: rh(50),
  },
  fieldError:   { borderColor: colors.red300 },
  fieldText:    { flex: 1, paddingVertical: rh(10) },
  errorText:    { marginTop: rh(2) },
  compactField: {
    width: rh(50), height: rh(50),
    borderWidth: 1.5, borderRadius: borderRadius.md,
    backgroundColor: colors.white,
    justifyContent: 'center', alignItems: 'center',
  },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(49,48,49,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: rw(20),
  },
  card: {
    width: '100%', maxWidth: 360,
    backgroundColor: colors.white100,
    borderRadius: borderRadius.xl,
    paddingHorizontal: rw(16),
    paddingTop: rh(18), paddingBottom: rh(14),
    gap: rh(12),
    shadowColor: colors.black100,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18, shadowRadius: rw(16),
    elevation: 12,
  },

  header:      { flexDirection: 'row', alignItems: 'center' },
  headerTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  navBtn:      { padding: rw(4) },
  divider:     { height: 1 },

  footer:      { flexDirection: 'row', justifyContent: 'flex-end', gap: rw(10) },
  cancelBtn:   { paddingVertical: rh(10), paddingHorizontal: rw(16), borderRadius: borderRadius.md },
  confirmBtn:  { paddingVertical: rh(10), paddingHorizontal: rw(20), borderRadius: borderRadius.md },
});
