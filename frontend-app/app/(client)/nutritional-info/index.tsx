import React, { useState, useEffect } from 'react';
import {
  View, ScrollView, StyleSheet, KeyboardAvoidingView, Platform,
  TouchableOpacity, Modal, TextInput, Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { CustomText } from '@/components/common/CustomText';
import { CustomButton } from '@/components/common/CustomButton';
import { CustomTextField } from '@/components/common/CustomTextField';
import { AppLoading } from '@/components/common/AppLoading';
import { NutritionalInfoSkeleton } from '@/components/common/Skeleton';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { nutritionalInfoService } from '@/services/nutritionalInfo.service';
import { userPlanService } from '@/services/userPlan.service';
import { useAuthStore } from '@/stores/auth.store';
import { buildWhatsAppUrl } from '@/constants/contact';
import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';
import { withAlpha } from '@/theme/colorMath';
import type { NutritionalData } from '@/types';

// ─── Types ────────────────────────────────────────────────────────────────────

type DiseaseBoolKey = 'hasDiabetes' | 'hasDyslipidemias' | 'hasObesity' | 'hasHypertension' | 'hasCancer' | 'hasThyroidIssues';
type MeasureKey    = 'weight' | 'height' | 'neckCircumference' | 'waistCircumference' | 'hipCircumference';

// ─── Constants ────────────────────────────────────────────────────────────────

const MARITAL_OPTIONS   = ['Soltero/a', 'Casado/a', 'Divorciado/a', 'Viudo/a', 'Unión libre'];
const FREQUENCY_OPTIONS = ['Diario', 'Semanal', 'Mensual', 'Trimestral', 'Semestral', 'Anual'];

const STEPS = [
  { label: 'Personal',   icon: 'person-outline'    as const },
  { label: 'Hábitos',    icon: 'nutrition-outline' as const },
  { label: 'Médicos',    icon: 'medical-outline'   as const },
  { label: 'Medidas',    icon: 'body-outline'      as const },
];

const DISEASES: Array<{ key: DiseaseBoolKey; label: string; icon: string }> = [
  { key: 'hasDiabetes',      label: 'Diabetes',      icon: 'water-outline'       },
  { key: 'hasDyslipidemias', label: 'Dislipidemias', icon: 'trending-up-outline' },
  { key: 'hasObesity',       label: 'Obesidad',       icon: 'body-outline'        },
  { key: 'hasHypertension',  label: 'Hipertensión',   icon: 'pulse-outline'       },
  { key: 'hasCancer',        label: 'Cáncer',         icon: 'medical-outline'     },
  { key: 'hasThyroidIssues', label: 'Tiroides',       icon: 'thermometer-outline' },
];

const MEASURES: Array<{ key: MeasureKey; label: string; unit: string; icon: string }> = [
  { key: 'weight',             label: 'Peso',    unit: 'kg', icon: 'scale-outline'  },
  { key: 'height',             label: 'Talla',   unit: 'cm', icon: 'resize-outline' },
  { key: 'neckCircumference',  label: 'Cuello',  unit: 'cm', icon: 'remove-circle-outline' },
  { key: 'waistCircumference', label: 'Cintura', unit: 'cm', icon: 'radio-button-on-outline' },
  { key: 'hipCircumference',   label: 'Cadera',  unit: 'cm', icon: 'ellipse-outline' },
];

const defaultData: NutritionalData = {
  personalInformation: {
    completeName: '', birthDate: '', age: '', gender: '',
    maritalStatus: '', address: '', occupation: '', phone: '', email: '',
  },
  eatingHabits: {
    numberOfMeals: 3, medicationAllergy: '', usesSupplements: false,
    supplementDetail: '', consumesAlcohol: false, alcoholDetail: '',
    smokes: false, smokesDetail: '', isPregnant: false, pregnancyWeeks: 0,
    hasPhysicalInjuries: false, injuriesDetail: '', physicaActivityDetail: '', otherDetails: '',
  },
  diseasesInformation: {
    hasDiabetes: false, hasDyslipidemias: false, hasObesity: false,
    hasHypertension: false, hasCancer: false, hasThyroidIssues: false, otherDiseases: '',
  },
  anthropometricData: { weight: 0, height: 0, neckCircumference: 0, waistCircumference: 0, hipCircumference: 0 },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function computeAge(birthdate: string): string {
  if (!birthdate) return '';
  const birth = new Date(birthdate);
  if (isNaN(birth.getTime())) return '';
  return String(Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 3600 * 1000)));
}

function fmtDate(d: string): string {
  if (!d) return '—';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString('es-EC', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// ─── StepBar ──────────────────────────────────────────────────────────────────

function StepBar({ current }: { current: number }) {
  const theme = useTheme();
  return (
    <View style={[stepbar.row, { borderBottomColor: colors.grey50 }]}>
      {STEPS.map((s, i) => {
        const done   = i + 1 < current;
        const active = i + 1 === current;
        return (
          <React.Fragment key={s.label}>
            <View style={stepbar.item}>
              <View style={[
                stepbar.circle,
                { backgroundColor: colors.grey50 },
                done && stepbar.done,
                active && [stepbar.active, { backgroundColor: theme.brand200 }],
              ]}>
                {done
                  ? <Ionicons name="checkmark-outline" size={rw(12)} color={colors.white100} />
                  : <Ionicons name={s.icon} size={rw(12)} color={active ? theme.onBrand : colors.grey200} />
                }
              </View>
              <CustomText
                size="xs"
                weight={active ? 'semibold' : 'normal'}
                color={active ? 'brand200' : 'grey100'}
                align="center"
              >
                {s.label}
              </CustomText>
            </View>
            {i < STEPS.length - 1 && (
              <View style={[stepbar.line, { backgroundColor: colors.grey50 }, done && stepbar.lineDone]} />
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const stepbar = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: rw(20), paddingVertical: rh(14),
    backgroundColor: colors.white,
    borderBottomWidth: 1,
  },
  item:     { alignItems: 'center', gap: rh(4), minWidth: rw(52) },
  circle: {
    width: rw(28), height: rw(28), borderRadius: rw(14),
    justifyContent: 'center', alignItems: 'center',
  },
  done:     { backgroundColor: colors.green200 },
  active:   {},
  line:     { flex: 1, height: 2, marginBottom: rh(16) },
  lineDone: { backgroundColor: colors.green200 },
});

// ─── SectionHeader ────────────────────────────────────────────────────────────

function SectionHeader({ title, icon, subtitle }: { title: string; icon: string; subtitle?: string }) {
  const theme = useTheme();
  return (
    <View style={sh.row}>
      <View style={[sh.iconBg, { backgroundColor: colors.grey50 }]}>
        <Ionicons name={icon as any} size={rw(20)} color={theme.brand200} />
      </View>
      <View style={{ flex: 1 }}>
        <CustomText size="lg" weight="bold" color="brand400">{title}</CustomText>
        {!!subtitle && <CustomText size="xs" color="grey100">{subtitle}</CustomText>}
      </View>
    </View>
  );
}

const sh = StyleSheet.create({
  row:   { flexDirection: 'row', alignItems: 'center', gap: rw(12) },
  iconBg: {
    width: rw(44), height: rw(44), borderRadius: rw(22),
    justifyContent: 'center', alignItems: 'center',
  },
});

// ─── FieldHelp ───────────────────────────────────────────────────────────────

function FieldHelp({ text }: { text: string }) {
  return (
    <View style={fh.row}>
      <Ionicons name="information-circle-outline" size={rw(13)} color={colors.grey100} />
      <CustomText size="xs" color="grey100" style={{ flex: 1 }}>{text}</CustomText>
    </View>
  );
}

const fh = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: rw(5), marginTop: -rh(4) },
});

// ─── InfoChip (auto-filled field) ─────────────────────────────────────────────

function InfoChip({ label, value, icon }: { label: string; value: string; icon: string }) {
  const theme = useTheme();
  return (
    <View style={chip.container}>
      <View style={[chip.iconBg, { backgroundColor: colors.grey50 }]}>
        <Ionicons name={icon as any} size={rw(13)} color={theme.brand200} />
      </View>
      <View style={{ flex: 1 }}>
        <CustomText size="xs" color="grey100" numberOfLines={1}>{label}</CustomText>
        <CustomText size="sm" weight="semibold" color="black100" numberOfLines={1}>
          {value || '—'}
        </CustomText>
      </View>
    </View>
  );
}

const chip = StyleSheet.create({
  container: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: rw(8),
    backgroundColor: colors.grey50,
    borderRadius: borderRadius.lg,
    padding: rw(12),
  },
  iconBg: {
    width: rw(28), height: rw(28), borderRadius: rw(14),
    justifyContent: 'center', alignItems: 'center',
  },
});

// ─── SelectPicker ─────────────────────────────────────────────────────────────

function SelectPicker({ label, value, options, onSelect }: {
  label: string; value: string; options: string[]; onSelect: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <>
      <TouchableOpacity style={[pick.field, { borderColor: colors.grey50 }]} onPress={() => setOpen(true)} activeOpacity={0.8}>
        <CustomText size="xs" color="grey100">{label}</CustomText>
        <View style={pick.valueRow}>
          <CustomText size="sm" color={value ? 'black100' : 'grey100'} style={{ flex: 1 }}>
            {value || 'Seleccionar...'}
          </CustomText>
          <Ionicons name="chevron-down-outline" size={rw(16)} color={colors.grey100} />
        </View>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={pick.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={[pick.sheet, { paddingBottom: insets.bottom + rh(16) }]}>
            <View style={[pick.handle, { backgroundColor: colors.grey50 }]} />
            <CustomText size="md" weight="semibold" color="black100" style={pick.title}>{label}</CustomText>
            {options.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[pick.option, { borderBottomColor: colors.grey50 }]}
                onPress={() => { onSelect(opt); setOpen(false); }}
              >
                <CustomText
                  size="sm"
                  weight={value === opt ? 'semibold' : 'normal'}
                  color={value === opt ? 'brand200' : 'black100'}
                  style={{ flex: 1 }}
                >
                  {opt}
                </CustomText>
                {value === opt && (
                  <Ionicons name="checkmark-circle" size={rw(20)} color={theme.brand200} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const pick = StyleSheet.create({
  field: {
    borderWidth: 1.5,
    borderRadius: borderRadius.lg,
    padding: rw(14), gap: rh(4),
    backgroundColor: colors.white100,
  },
  valueRow: { flexDirection: 'row', alignItems: 'center', marginTop: rh(2) },
  overlay:  { flex: 1, backgroundColor: colors.blackAlpha45, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.white100,
    borderTopLeftRadius: rw(24), borderTopRightRadius: rw(24),
    paddingTop: rh(12), paddingHorizontal: rw(20),
  },
  handle: {
    width: rw(40), height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: rh(16),
  },
  title: { marginBottom: rh(8) },
  option: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: rh(14),
    borderBottomWidth: 1,
  },
});

// ─── YesNoToggle ──────────────────────────────────────────────────────────────

function YesNoToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const theme = useTheme();
  return (
    <View style={[tog.row, { borderColor: colors.grey50 }]}>
      <TouchableOpacity
        style={[tog.btn, tog.left, { borderRightColor: colors.grey50 }, value && [tog.active, { backgroundColor: theme.brand200 }]]}
        onPress={() => onChange(true)}
        activeOpacity={0.85}
      >
        <CustomText size="xs" weight={value ? 'semibold' : 'normal'} style={{ color: value ? theme.onBrand : colors.grey100 }}>
          Sí
        </CustomText>
      </TouchableOpacity>
      <TouchableOpacity
        style={[tog.btn, tog.right, { borderLeftColor: colors.grey50 }, !value && [tog.active, { backgroundColor: theme.brand200 }]]}
        onPress={() => onChange(false)}
        activeOpacity={0.85}
      >
        <CustomText size="xs" weight={!value ? 'semibold' : 'normal'} style={{ color: !value ? theme.onBrand : colors.grey100 }}>
          No
        </CustomText>
      </TouchableOpacity>
    </View>
  );
}

const tog = StyleSheet.create({
  row:    { flexDirection: 'row', borderRadius: borderRadius.full, overflow: 'hidden', borderWidth: 1.5 },
  btn:    { paddingVertical: rh(7), paddingHorizontal: rw(18), backgroundColor: colors.white100 },
  left:   { borderRightWidth: 0.5 },
  right:  { borderLeftWidth: 0.5 },
  active: {},
});

// ─── HabitRow ─────────────────────────────────────────────────────────────────

function HabitRow({ label, icon, value, onChange, children }: {
  label: string; icon: string; value: boolean;
  onChange: (v: boolean) => void; children?: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={[hab.wrapper, { borderColor: colors.grey50 }]}>
      <View style={hab.row}>
        <View style={[hab.iconBg, { backgroundColor: colors.grey50 }]}>
          <Ionicons name={icon as any} size={rw(15)} color={theme.brand200} />
        </View>
        <CustomText size="sm" color="black100" style={{ flex: 1 }}>{label}</CustomText>
        <YesNoToggle value={value} onChange={onChange} />
      </View>
      {value && !!children && <View style={hab.detail}>{children}</View>}
    </View>
  );
}

const hab = StyleSheet.create({
  wrapper: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: rw(14), gap: rh(10),
    borderWidth: 1,
    elevation: 1,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  row:   { flexDirection: 'row', alignItems: 'center', gap: rw(10) },
  iconBg: {
    width: rw(32), height: rw(32), borderRadius: rw(16),
    justifyContent: 'center', alignItems: 'center',
  },
  detail: { paddingTop: rh(2) },
});

// ─── MealStepper ──────────────────────────────────────────────────────────────

function MealStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const theme = useTheme();
  return (
    <View style={[meal.container, { borderColor: colors.grey50 }]}>
      <View style={meal.labelRow}>
        <View style={[meal.iconBg, { backgroundColor: colors.grey50 }]}>
          <Ionicons name="restaurant-outline" size={rw(16)} color={theme.brand200} />
        </View>
        <CustomText size="sm" color="black100" style={{ flex: 1 }}>Número de comidas al día</CustomText>
      </View>
      <View style={meal.counter}>
        <TouchableOpacity
          style={[meal.btn, { borderColor: colors.grey50 }, value <= 1 && meal.btnDis]}
          onPress={() => onChange(Math.max(1, value - 1))}
          disabled={value <= 1}
          activeOpacity={0.8}
        >
          <Ionicons name="remove-outline" size={rw(22)} color={value > 1 ? theme.brand200 : colors.grey200} />
        </TouchableOpacity>
        <View style={meal.numWrap}>
          <CustomText size="3xl" weight="bold" color="brand200">{value}</CustomText>
          <CustomText size="xs" color="grey100">comidas</CustomText>
        </View>
        <TouchableOpacity
          style={[meal.btn, { borderColor: colors.grey50 }, value >= 10 && meal.btnDis]}
          onPress={() => onChange(Math.min(10, value + 1))}
          disabled={value >= 10}
          activeOpacity={0.8}
        >
          <Ionicons name="add-outline" size={rw(22)} color={value < 10 ? theme.brand200 : colors.grey200} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const meal = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: rw(16), gap: rh(14),
    borderWidth: 1,
    elevation: 1,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: rw(10) },
  iconBg: {
    width: rw(32), height: rw(32), borderRadius: rw(16),
    justifyContent: 'center', alignItems: 'center',
  },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: rw(8) },
  btn: {
    width: rw(48), height: rw(48), borderRadius: rw(24),
    borderWidth: 1.5,
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: colors.white100,
  },
  btnDis:  { opacity: 0.35 },
  numWrap: { alignItems: 'center', gap: rh(2) },
});

// ─── DiseaseCard ──────────────────────────────────────────────────────────────

function DiseaseCard({ label, icon, active, onToggle, cardWidth }: {
  label: string; icon: string; active: boolean; onToggle: () => void; cardWidth: number;
}) {
  const theme = useTheme();
  return (
    <TouchableOpacity
      style={[
        dis.card,
        { width: cardWidth, borderColor: colors.grey50 },
        active && [dis.cardActive, { borderColor: withAlpha(theme.brand200, '80'), backgroundColor: withAlpha(theme.brand200, '0A') }],
      ]}
      onPress={onToggle}
      activeOpacity={0.8}
    >
      <View style={[dis.iconBg, { backgroundColor: colors.grey50 }, active && [dis.iconBgActive, { backgroundColor: theme.brand200 }]]}>
        <Ionicons name={icon as any} size={rw(22)} color={active ? theme.onBrand : colors.grey100} />
      </View>
      <CustomText
        size="xs"
        weight={active ? 'semibold' : 'normal'}
        color={active ? 'brand200' : 'grey100'}
        align="center"
        numberOfLines={2}
      >
        {label}
      </CustomText>
    </TouchableOpacity>
  );
}

const dis = StyleSheet.create({
  card: {
    alignItems: 'center', gap: rh(8),
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: rw(14),
    borderWidth: 1.5,
    elevation: 1,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  cardActive:   {},
  iconBg: {
    width: rw(48), height: rw(48), borderRadius: rw(24),
    justifyContent: 'center', alignItems: 'center',
  },
  iconBgActive: {},
});

// ─── MeasureInput ─────────────────────────────────────────────────────────────

function MeasureInput({ label, icon, value, unit, onChange }: {
  label: string; icon: string; value: number; unit: string; onChange: (v: number) => void;
}) {
  const { fs } = useResponsive();
  const theme = useTheme();
  return (
    <View style={[meas.card, { borderColor: colors.grey50 }]}>
      <View style={[meas.iconBg, { backgroundColor: colors.grey50 }]}>
        <Ionicons name={icon as any} size={rw(18)} color={theme.brand200} />
      </View>
      {/* Text + input — flex:1 so it never pushes the badge out */}
      <View style={{ flex: 1 }}>
        <CustomText size="xs" color="grey100">{label}</CustomText>
        <TextInput
          style={[meas.input, { fontSize: fs(16) }, { outlineStyle: 'none' } as any]}
          value={value === 0 ? '' : String(value)}
          onChangeText={(t) => onChange(parseFloat(t.replace(',', '.')) || 0)}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.grey200}
        />
      </View>
      {/* Badge at card-row level — always inside card padding */}
      <View style={[meas.unitBadge, { backgroundColor: colors.grey50 }]}>
        <CustomText size="xs" weight="semibold" color="brand300">{unit}</CustomText>
      </View>
    </View>
  );
}

const meas = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: rw(14),
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: rw(16),
    borderWidth: 1,
    elevation: 1,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  iconBg: {
    width: rw(44), height: rw(44), borderRadius: rw(22),
    justifyContent: 'center', alignItems: 'center',
  },
  input: {
    color: colors.black100,
    fontFamily: 'Montserrat_600SemiBold',
    padding: 0,
    marginTop: rh(4),
  },
  unitBadge: {
    paddingHorizontal: rw(10), paddingVertical: rh(4),
    borderRadius: borderRadius.sm,
    alignSelf: 'center',
  },
});

// ─── NoPlanBanner ─────────────────────────────────────────────────────────────

function NoPlanBanner() {
  const router = useRouter();
  const theme = useTheme();
  return (
    <View style={npl.wrap}>
      <View style={[npl.iconWrap, { backgroundColor: colors.grey50 }]}>
        <Ionicons name="lock-closed-outline" size={rw(36)} color={theme.brand200} />
      </View>
      <CustomText size="xl" weight="bold" color="brand400" align="center">Necesitas un plan</CustomText>
      <CustomText size="sm" color="grey100" align="center">
        La ficha nutricional está disponible para miembros con un plan activo o en proceso de activación.
      </CustomText>
      <CustomButton
        label="Ver planes"
        onPress={() => router.push('/(client)/plans')}
        style={{ backgroundColor: theme.brand200, marginTop: rh(4) }}
      />
      <TouchableOpacity
        style={npl.wa}
        onPress={() => Linking.openURL(buildWhatsAppUrl('Hola, quiero activar un plan'))}
        activeOpacity={0.8}
      >
        <Ionicons name="logo-whatsapp" size={rw(18)} color={colors.white} />
        <CustomText size="sm" weight="semibold" color="white100">Hablar por WhatsApp</CustomText>
      </TouchableOpacity>
    </View>
  );
}

const npl = StyleSheet.create({
  wrap:    { flex: 1, alignItems: 'center', justifyContent: 'center', padding: rw(32), gap: rh(14) },
  iconWrap: {
    width: rw(80), height: rw(80), borderRadius: rw(40),
    justifyContent: 'center', alignItems: 'center',
    marginBottom: rh(8),
  },
  wa: {
    flexDirection: 'row', alignItems: 'center', gap: rw(8),
    backgroundColor: colors.whatsapp,
    paddingVertical: rh(12), paddingHorizontal: rw(20),
    borderRadius: borderRadius.lg,
  },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function NutritionalInfoPage() {
  const router      = useRouter();
  const insets      = useSafeAreaInsets();
  const { user }    = useAuthStore();
  const { show }    = useSnackBar();
  const queryClient = useQueryClient();
  const { width }   = useResponsive();
  const theme       = useTheme();

  const [step, setStep]         = useState(1);
  const [formData, setFormData] = useState<NutritionalData>(defaultData);

  // Disease card width: 3 columns, gap rw(10), container padding rw(16) each side
  const diseaseCardW = (width - rw(32) - rw(20)) / 3;

  // ── Queries ────────────────────────────────────────────────────────────────

  const { data: plans = [], isLoading: plansLoading } = useQuery({
    queryKey: ['userPlans', user?.id],
    queryFn: () => userPlanService.getAll(user?.id),
    enabled: !!user?.id,
  });

  const { data: existing, isLoading: infoLoading } = useQuery({
    queryKey: ['nutritionalInfo', user?.id],
    queryFn:  () => nutritionalInfoService.getByUser(user!.id),
    enabled:  !!user?.id,
  });

  const isLoading = plansLoading || infoLoading;
  const hasPlan   = plans.some((p) => p.status === 'A' || p.status === 'I');

  // ── Pre-fill ───────────────────────────────────────────────────────────────

  useEffect(() => {
    if (infoLoading) return;
    if (existing) {
      setFormData(existing.nutritionalData);
    } else if (user) {
      setFormData((f) => ({
        ...f,
        personalInformation: {
          ...f.personalInformation,
          completeName: `${user.name} ${user.lastname}`,
          birthDate:    user.birthdate ?? '',
          age:          computeAge(user.birthdate ?? ''),
          gender:       user.gender   ?? '',
          phone:        user.phone    ?? '',
          email:        user.email    ?? '',
        },
      }));
    }
  }, [existing, infoLoading, user]);

  // ── Mutation ───────────────────────────────────────────────────────────────

  const saveMutation = useMutation({
    mutationFn: () => {
      if (existing) {
        return nutritionalInfoService.update(existing.id, { nutritionalData: formData });
      }
      return nutritionalInfoService.create({ userId: user!.id, nutritionalData: formData });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nutritionalInfo'] });
      show(existing ? '¡Ficha actualizada con éxito!' : '¡Ficha nutricional creada!', 'success');
    },
    onError: (e: Error) => show(e.message, 'error'),
  });

  // ── Updaters ───────────────────────────────────────────────────────────────

  const setPI = <K extends keyof NutritionalData['personalInformation']>(
    key: K, val: NutritionalData['personalInformation'][K],
  ) => setFormData((f) => ({ ...f, personalInformation: { ...f.personalInformation, [key]: val } }));

  const setEH = <K extends keyof NutritionalData['eatingHabits']>(
    key: K, val: NutritionalData['eatingHabits'][K],
  ) => setFormData((f) => ({ ...f, eatingHabits: { ...f.eatingHabits, [key]: val } }));

  const setDI = <K extends keyof NutritionalData['diseasesInformation']>(
    key: K, val: NutritionalData['diseasesInformation'][K],
  ) => setFormData((f) => ({ ...f, diseasesInformation: { ...f.diseasesInformation, [key]: val } }));

  const setAD = (key: MeasureKey, val: number) =>
    setFormData((f) => ({ ...f, anthropometricData: { ...f.anthropometricData, [key]: val } }));

  // ── Render ─────────────────────────────────────────────────────────────────

  if (isLoading) return <NutritionalInfoSkeleton />;

  if (!hasPlan) {
    return (
      <View style={[styles.root, { paddingBottom: insets.bottom }]}>
        <ScreenHeader title="Ficha Nutricional" subtitle="Disponible con tu membresía activa">
          <NoPlanBanner />
        </ScreenHeader>
      </View>
    );
  }

  const pi = formData.personalInformation;
  const eh = formData.eatingHabits;
  const di = formData.diseasesInformation;
  const ad = formData.anthropometricData;

  const isFemale = ['F', 'Femenino', 'femenino', 'female', 'FEMENINO'].includes(pi.gender);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.root, { paddingBottom: insets.bottom }]}>

        <ScreenHeader
          title="Ficha Nutricional"
          subtitle="Tu perfil nutricional personalizado"
          rightAction={
            existing ? (
              <TouchableOpacity onPress={() => router.push('/(client)/nutritional-info/pdf')}>
                <Ionicons name="document-text-outline" size={22} color={colors.white100} />
              </TouchableOpacity>
            ) : undefined
          }
        >

        <StepBar current={step} />

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >

          {/* ── PASO 1: Información Personal ────────────────────────────── */}
          {step === 1 && (
            <View style={styles.section}>
              <SectionHeader
                title="Información Personal"
                icon="person-outline"
                subtitle="Cargado automáticamente desde tu perfil"
              />

              {/* Auto-filled chips — 2 per row */}
              <View style={styles.chipRow}>
                <InfoChip label="Nombre" value={pi.completeName} icon="person-outline" />
                <InfoChip label="Email"  value={pi.email}        icon="mail-outline" />
              </View>
              <View style={styles.chipRow}>
                <InfoChip label="Teléfono"    value={pi.phone}          icon="call-outline" />
                <InfoChip label="Nacimiento"  value={fmtDate(pi.birthDate)} icon="calendar-outline" />
              </View>
              <View style={styles.chipRow}>
                <InfoChip label="Género" value={pi.gender}                   icon="person-circle-outline" />
                <InfoChip label="Edad"   value={pi.age ? `${pi.age} años` : '—'} icon="time-outline" />
              </View>

              <View style={styles.divider}>
                <View style={[styles.divLine, { backgroundColor: colors.grey50 }]} />
                <CustomText size="xs" color="grey100">Completa tu información</CustomText>
                <View style={[styles.divLine, { backgroundColor: colors.grey50 }]} />
              </View>

              <SelectPicker
                label="Estado civil"
                value={pi.maritalStatus}
                options={MARITAL_OPTIONS}
                onSelect={(v) => setPI('maritalStatus', v)}
              />
              <CustomTextField
                label="Dirección"
                value={pi.address}
                onChangeText={(v) => setPI('address', v)}
              />
              <CustomTextField
                label="Ocupación"
                value={pi.occupation}
                onChangeText={(v) => setPI('occupation', v)}
              />
            </View>
          )}

          {/* ── PASO 2: Hábitos Alimenticios ────────────────────────────── */}
          {step === 2 && (
            <View style={styles.section}>
              <SectionHeader
                title="Hábitos Alimenticios"
                icon="nutrition-outline"
                subtitle="Cuéntanos sobre tu estilo de vida"
              />

              <MealStepper value={eh.numberOfMeals} onChange={(v) => setEH('numberOfMeals', v)} />

              <View style={styles.fieldGroup}>
                <CustomTextField
                  label="Alergias o medicamentos que tomas"
                  value={eh.medicationAllergy}
                  onChangeText={(v) => setEH('medicationAllergy', v)}
                  type="multiline"
                />
                <FieldHelp text="Ej: Lactosa, Gluten, Ibuprofeno, Omeprazol. Escribe 'Ninguna' si no aplica." />
              </View>

              <View style={styles.fieldGroup}>
                <CustomTextField
                  label="Actividad física que realizas"
                  value={eh.physicaActivityDetail}
                  onChangeText={(v) => setEH('physicaActivityDetail', v)}
                  type="multiline"
                />
                <FieldHelp text="Ej: Caminata 30 min diaria, pesas 3 veces por semana, sedentario, etc." />
              </View>

              <HabitRow
                label="¿Usas suplementos?"
                icon="flask-outline"
                value={eh.usesSupplements}
                onChange={(v) => setEH('usesSupplements', v)}
              >
                <CustomTextField
                  label="¿Cuáles suplementos?"
                  value={eh.supplementDetail}
                  onChangeText={(v) => setEH('supplementDetail', v)}
                />
              </HabitRow>

              <HabitRow
                label="¿Consumes alcohol?"
                icon="wine-outline"
                value={eh.consumesAlcohol}
                onChange={(v) => setEH('consumesAlcohol', v)}
              >
                <SelectPicker
                  label="Frecuencia de consumo"
                  value={eh.alcoholDetail}
                  options={FREQUENCY_OPTIONS}
                  onSelect={(v) => setEH('alcoholDetail', v)}
                />
              </HabitRow>

              <HabitRow
                label="¿Fumas?"
                icon="flame-outline"
                value={eh.smokes}
                onChange={(v) => setEH('smokes', v)}
              >
                <SelectPicker
                  label="Frecuencia"
                  value={eh.smokesDetail}
                  options={FREQUENCY_OPTIONS}
                  onSelect={(v) => setEH('smokesDetail', v)}
                />
              </HabitRow>

              {isFemale && (
                <HabitRow
                  label="¿Estás embarazada?"
                  icon="heart-outline"
                  value={eh.isPregnant}
                  onChange={(v) => setEH('isPregnant', v)}
                >
                  <View style={styles.fieldGroup}>
                    <CustomTextField
                      label="Semanas de gestación"
                      value={String(eh.pregnancyWeeks || '')}
                      onChangeText={(v) => setEH('pregnancyWeeks', parseInt(v, 10) || 0)}
                      type="number"
                    />
                    <FieldHelp text="Ingresa el número de semanas de gestación (ej: 12, 24, 36)." />
                  </View>
                </HabitRow>
              )}

              <HabitRow
                label="¿Tienes lesiones físicas?"
                icon="bandage-outline"
                value={eh.hasPhysicalInjuries}
                onChange={(v) => setEH('hasPhysicalInjuries', v)}
              >
                <CustomTextField
                  label="Describe tus lesiones"
                  value={eh.injuriesDetail}
                  onChangeText={(v) => setEH('injuriesDetail', v)}
                  type="multiline"
                />
              </HabitRow>
            </View>
          )}

          {/* ── PASO 3: Antecedentes Médicos ────────────────────────────── */}
          {step === 3 && (
            <View style={styles.section}>
              <SectionHeader
                title="Antecedentes Médicos"
                icon="medical-outline"
                subtitle="Selecciona las condiciones que aplican"
              />

              <View style={styles.diseaseGrid}>
                {DISEASES.map((d) => (
                  <DiseaseCard
                    key={d.key}
                    label={d.label}
                    icon={d.icon}
                    active={di[d.key]}
                    onToggle={() => setDI(d.key, !di[d.key])}
                    cardWidth={diseaseCardW}
                  />
                ))}
              </View>

              <View style={styles.fieldGroup}>
                <CustomTextField
                  label="Otras enfermedades o condiciones (Opcional)"
                  value={di.otherDiseases}
                  onChangeText={(v) => setDI('otherDiseases', v)}
                  type="multiline"
                />
                <FieldHelp text="Ej: Gastritis crónica, artritis, anemia, asma, etc. Incluye también antecedentes familiares relevantes." />
              </View>
            </View>
          )}

          {/* ── PASO 4: Medidas Corporales ──────────────────────────────── */}
          {step === 4 && (
            <View style={styles.section}>
              <SectionHeader
                title="Medidas Corporales"
                icon="body-outline"
                subtitle="Ingresa tus medidas actuales en kg y cm"
              />

              {MEASURES.map((m) => (
                <MeasureInput
                  key={m.key}
                  label={m.label}
                  icon={m.icon}
                  value={ad[m.key]}
                  unit={m.unit}
                  onChange={(v) => setAD(m.key, v)}
                />
              ))}
            </View>
          )}

        </ScrollView>

        {/* ── Navigation bar ──────────────────────────────────────────────── */}
        <View style={[styles.navRow, { borderTopColor: colors.grey50 }]}>
          {step > 1 ? (
            <TouchableOpacity style={[styles.backBtn, { borderColor: colors.grey50 }]} onPress={() => setStep((s) => s - 1)} activeOpacity={0.8}>
              <Ionicons name="chevron-back" size={rw(20)} color={theme.brand200} />
              <CustomText size="sm" weight="semibold" color="brand200">Atrás</CustomText>
            </TouchableOpacity>
          ) : (
            <View />
          )}

          {step < 4 ? (
            <TouchableOpacity style={[styles.nextBtn, { backgroundColor: theme.brand200 }]} onPress={() => setStep((s) => s + 1)} activeOpacity={0.85}>
              <CustomText size="sm" weight="semibold" color="white100">Siguiente</CustomText>
              <Ionicons name="chevron-forward" size={rw(20)} color={colors.white100} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.nextBtn, { backgroundColor: theme.brand200 }, saveMutation.isPending && styles.btnDisabled]}
              onPress={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
              activeOpacity={0.85}
            >
              {saveMutation.isPending ? (
                <CustomText size="sm" weight="semibold" color="white100">Guardando...</CustomText>
              ) : (
                <>
                  <Ionicons name="checkmark-outline" size={rw(18)} color={colors.white100} />
                  <CustomText size="sm" weight="semibold" color="white100">
                    {existing ? 'Actualizar' : 'Guardar'}
                  </CustomText>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        </ScreenHeader>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.white100 },
  content: { padding: rw(16), gap: rh(14), paddingBottom: rh(24) },
  section: { gap: rh(12) },

  chipRow:     { flexDirection: 'row', gap: rw(10) },
  diseaseGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rw(10) },
  fieldGroup:  { gap: rh(4) },

  divider: {
    flexDirection: 'row', alignItems: 'center', gap: rw(10),
    marginVertical: rh(4),
  },
  divLine: { flex: 1, height: 1 },

  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: rw(16),
    borderTopWidth: 1,
    backgroundColor: colors.white100,
  },
  backBtn: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    borderWidth: 1.5,
    paddingVertical: rh(12), paddingHorizontal: rw(20),
    borderRadius: borderRadius.lg,
  },
  nextBtn: {
    flexDirection: 'row', alignItems: 'center', gap: rw(8),
    paddingVertical: rh(12), paddingHorizontal: rw(24),
    borderRadius: borderRadius.lg,
  },
  btnDisabled: { opacity: 0.6 },
});
