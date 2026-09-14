import { useRef, useState } from 'react';
import {
  View, ScrollView, StyleSheet,
  TouchableOpacity, Clipboard, Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ImagePickerCropper } from '@/components/common/ImagePickerCropper';
import type { ImagePickerCropperRef } from '@/components/common/ImagePickerCropper';
import { Ionicons } from '@expo/vector-icons';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { CustomText } from '@/components/common/CustomText';
import { CustomButton } from '@/components/common/CustomButton';
import { AppLoading } from '@/components/common/AppLoading';
import { PaymentSkeleton } from '@/components/common/Skeleton';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { planService, totalPlanClasses } from '@/services/plan.service';
import { userPlanService } from '@/services/userPlan.service';
import { paymentMethodService } from '@/services/paymentMethod.service';
import type { PaymentMethod } from '@/services/paymentMethod.service';
import { useAuthStore } from '@/stores/auth.store';
import { buildWhatsAppUrl } from '@/constants/contact';
import { colors, borderRadius, rw, rh } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';

// ─── Bank data ────────────────────────────────────────────────────────────────
// Viene de GET /payment-methods (tenant activo) — dejó de ser un literal
// hardcodeado de Curve/Produbanco, ver payment_methods en el backend.

function bankRows(pm: PaymentMethod): { label: string; value: string; copyable?: boolean }[] {
  const rows: { label: string; value: string; copyable?: boolean }[] = [];
  const d = pm.bankDetails;
  if (!d) return rows;
  if (d.bankName)      rows.push({ label: 'Banco',        value: d.bankName });
  if (d.accountNumber) rows.push({ label: 'Cuenta',       value: d.accountNumber, copyable: true });
  if (d.accountHolder) rows.push({ label: 'Razón social', value: d.accountHolder });
  if (d.taxId)         rows.push({ label: 'RUC',          value: d.taxId, copyable: true });
  if (d.instructions)  rows.push({ label: 'Instrucciones', value: d.instructions });
  return rows;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function PlanCard({ plan }: { plan: NonNullable<ReturnType<typeof usePlan>['data']> }) {
  const theme = useTheme();
  const now   = new Date();
  const end   = new Date(now);
  end.setDate(end.getDate() + (plan.classesValidityPeriod ?? 30));

  const fmt = (d: Date) =>
    d.toLocaleDateString('es-EC', { day: '2-digit', month: 'long', year: 'numeric' });

  const rows = [
    { label: 'Plan',            value: plan.name },
    { label: 'Descripción',     value: plan.description },
    { label: 'Clases',          value: `${totalPlanClasses(plan)} clases` },
    { label: 'Precio por clase', value: `$${plan.pricePerClass.toFixed(2)}` },
    { label: 'Vigencia desde',  value: fmt(now) },
    { label: 'Vigencia hasta',  value: fmt(end) },
  ];

  return (
    <View style={s.planCard}>
      {/* Price hero */}
      <View style={[s.planHero, { backgroundColor: theme.brand200 }]}>
        <View>
          <CustomText size="xl" weight="bold" color="white100">{plan.name}</CustomText>
          <CustomText size="sm" color="white200">{plan.description}</CustomText>
        </View>
        <View style={s.priceBadge}>
          <CustomText size="2xl" weight="bold" color="white100">
            ${plan.basePrice.toFixed(2)}
          </CustomText>
          <CustomText size="xs" color="white200">/ mes</CustomText>
        </View>
      </View>

      {/* Details */}
      <View style={s.planDetails}>
        {rows.map((r) => (
          <View key={r.label} style={s.planRow}>
            <CustomText size="sm" color="brand300" weight="medium" style={s.planLabel}>
              {r.label}
            </CustomText>
            <CustomText size="sm" color="black100" weight="semibold" style={s.planValue}>
              {r.value}
            </CustomText>
          </View>
        ))}
      </View>
    </View>
  );
}

function BankCard({ method }: { method: PaymentMethod }) {
  const { show } = useSnackBar();

  const copy = (value: string, label: string) => {
    Clipboard.setString(value);
    show(`${label} copiado al portapapeles`, 'info');
  };

  return (
    <View style={s.bankCard}>
      <View style={s.bankHeader}>
        <Ionicons name="business-outline" size={rw(20)} color={colors.white100} />
        <CustomText size="md" weight="semibold" color="white100">
          Datos de la cuenta
        </CustomText>
      </View>

      <View style={s.bankDivider} />

      {bankRows(method).map((row) => (
        <View key={row.label} style={s.bankRow}>
          <CustomText size="sm" color="white200" style={s.bankLabel}>{row.label}</CustomText>
          <TouchableOpacity
            style={s.bankValueRow}
            onPress={row.copyable ? () => copy(row.value, row.label) : undefined}
            disabled={!row.copyable}
            activeOpacity={row.copyable ? 0.7 : 1}
          >
            <CustomText size="sm" weight={row.copyable ? 'bold' : 'normal'} color="white100">
              {row.value}
            </CustomText>
            {!!row.copyable && (
              <Ionicons name="copy-outline" size={rw(14)} color={colors.white200} style={{ marginLeft: rw(4) }} />
            )}
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

// ─── Hook alias for type inference ───────────────────────────────────────────
function usePlan(planId: string | undefined) {
  return useQuery({
    queryKey: ['plan', planId],
    queryFn: () => planService.getById(planId!),
    enabled: !!planId,
  });
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function PaymentPage() {
  const router       = useRouter();
  const theme        = useTheme();
  const insets       = useSafeAreaInsets();
  const { planId }   = useLocalSearchParams<{ planId: string }>();
  const { user }     = useAuthStore();
  const queryClient  = useQueryClient();
  const { show }     = useSnackBar();
  const cropperRef                = useRef<ImagePickerCropperRef>(null);
  const [photoUri, setPhotoUri]   = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const { data: plan, isLoading: planLoading } = usePlan(planId);

  // Guard: check for existing active or pending plan before allowing payment
  const { data: existingPlans = [], isLoading: plansLoading } = useQuery({
    queryKey: ['userPlans', user?.id],
    queryFn: () => userPlanService.getAll(user?.id),
    enabled: !!user?.id,
    staleTime: 0,
  });

  const { data: paymentMethods = [], isLoading: paymentMethodsLoading } = useQuery({
    queryKey: ['paymentMethods'],
    queryFn: paymentMethodService.getAll,
    staleTime: 60000,
  });
  const bankMethod = paymentMethods.find((m) => m.typeCode === 'TRANSFER' && m.status === 'A');

  const isLoading = planLoading || plansLoading || paymentMethodsLoading;

  const hasActivePlan  = existingPlans.some((p) => p.status === 'A');
  const hasPendingPlan = existingPlans.some((p) => p.status === 'I');

  const createPlanMutation = useMutation({
    mutationFn: async (paymentPhotoUrl: string) => {
      const now = new Date();
      const end = new Date(now);
      end.setDate(end.getDate() + (plan?.classesValidityPeriod ?? 30));
      return userPlanService.create({
        userId: user!.id,
        planId: planId!,
        planStart: now.toISOString(),
        planEnd:   end.toISOString(),
        paymentPhoto: paymentPhotoUrl,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userPlans'] });
      setSubmitted(true);
    },
    onError: (e: Error) => show(e.message, 'error'),
  });

  const pickPhoto = () => cropperRef.current?.pick();

  const handleSubmit = async () => {
    if (!photoUri) {
      show('Adjunta el comprobante de pago para continuar.', 'error');
      return;
    }
    setUploading(true);
    try {
      const url = await userPlanService.uploadPaymentPhoto(photoUri, user?.dniNumber);
      createPlanMutation.mutate(url);
    } catch (e) {
      show((e as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  if (isLoading) return <PaymentSkeleton />;

  // Block: client already has an active or pending plan — never allow duplicates
  // Guard skipped if user just submitted (submitted=true), so the success view is never overridden
  if (!submitted && (hasActivePlan || hasPendingPlan)) {
    return (
      <ScreenHeader title="CheckOut" subtitle="Transferencia bancaria" icon="card-outline">
        <View style={s.blockWrap}>
          <Ionicons name="shield-checkmark-outline" size={rw(52)} color={theme.brand200} />
          <CustomText size="lg" weight="semibold" color="brand400" align="center">
            {hasActivePlan ? 'Ya tienes un plan activo' : 'Ya tienes un plan en proceso'}
          </CustomText>
          <CustomText size="sm" color="grey100" align="center">
            {hasActivePlan
              ? 'Tu plan actual está activo. Cuando lo hayas consumido podrás adquirir uno nuevo.'
              : 'Tu plan está siendo verificado. Una vez activado podrás adquirir uno nuevo.'}
          </CustomText>
          <TouchableOpacity
            style={[s.backBtn, { backgroundColor: theme.brand200 }]}
            onPress={() => router.replace('/(client)/dashboard')}
            activeOpacity={0.85}
          >
            <CustomText size="sm" weight="semibold" color="white100">Volver al inicio</CustomText>
          </TouchableOpacity>
        </View>
      </ScreenHeader>
    );
  }

  return (
    <>
    <ImagePickerCropper
      ref={cropperRef}
      cropMode="free"
      onPick={(uri: string) => setPhotoUri(uri)}
      onError={(e: Error) => show(e.message, 'error')}
    />
    <ScreenHeader title="CheckOut" subtitle="Transferencia bancaria" icon="card-outline">
      <ScrollView
        contentContainerStyle={[s.content, { paddingBottom: insets.bottom + rh(24) }]}
        showsVerticalScrollIndicator={false}
      >
        {submitted ? (
          /* ── Post-submission view ── */
          <>
            {/* Success banner */}
            <View style={s.successBanner}>
              <Ionicons name="checkmark-circle" size={rw(36)} color={colors.white100} />
              <CustomText size="lg" weight="semibold" color="white100" align="center">
                ¡Plan creado con éxito!
              </CustomText>
            </View>

            {/* Disclaimer */}
            <View style={s.disclaimerCard}>
              <CustomText size="sm" color="green200" align="justify">
                Estamos validando tu transferencia. Mientras tanto, tu plan permanecerá en estado
                inactivo. Una vez que confirmemos el pago, activaremos tu suscripción. Si tienes
                alguna duda, pulsa el botón de abajo para comunicarte con nosotros a través de
                WhatsApp. ¡Estamos aquí para ayudarte!
              </CustomText>
            </View>

            {/* WhatsApp — only after submission */}
            <TouchableOpacity
              style={s.waRow}
              onPress={() => Linking.openURL(buildWhatsAppUrl(`Hola, acabo de realizar el pago del plan y adjunto el comprobante. Cédula: ${user?.dniNumber}`))}
              activeOpacity={0.8}
            >
              <Ionicons name="logo-whatsapp" size={rw(18)} color={colors.white} />
              <CustomText size="sm" weight="semibold" color="white100">Informar pago</CustomText>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.replace('/(client)/dashboard')}
              activeOpacity={0.7}
              style={{ alignSelf: 'center', paddingVertical: rh(8) }}
            >
              <CustomText size="sm" color="brand200">Volver al inicio</CustomText>
            </TouchableOpacity>
          </>
        ) : (
          /* ── Form view ── */
          <>
            {/* Plan card */}
            {plan && <PlanCard plan={plan} />}

            {/* Bank data */}
            {bankMethod && <BankCard method={bankMethod} />}

            {/* Upload */}
            <View style={s.uploadSection}>
              <CustomText size="sm" weight="semibold" color="black100">
                Comprobante de pago *
              </CustomText>

              {photoUri ? (
                /* ── File attached card ── */
                <View style={s.attachedCard}>
                  <View style={s.attachedIcon}>
                    <Ionicons name="checkmark-circle" size={rw(28)} color={colors.white100} />
                  </View>
                  <View style={{ flex: 1, gap: rh(2) }}>
                    <CustomText size="sm" weight="semibold" color="black100">
                      Comprobante adjunto
                    </CustomText>
                    <CustomText size="xs" color="grey100">
                      Archivo listo para enviar
                    </CustomText>
                  </View>
                  <TouchableOpacity
                    style={[s.changeBtn, { borderColor: theme.beige200 }]}
                    onPress={pickPhoto}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="refresh-outline" size={rw(14)} color={theme.brand200} />
                    <CustomText size="xs" weight="semibold" color="brand200">Cambiar</CustomText>
                  </TouchableOpacity>
                </View>
              ) : (
                /* ── Empty upload zone ── */
                <TouchableOpacity style={[s.uploadBtn, { borderColor: theme.beige100 }]} onPress={pickPhoto} activeOpacity={0.8}>
                  <View style={s.uploadPlaceholder}>
                    <View style={[s.uploadIconBg, { backgroundColor: theme.beige100 }]}>
                      <Ionicons name="cloud-upload-outline" size={rw(28)} color={theme.brand200} />
                    </View>
                    <CustomText size="sm" weight="medium" color="black100">
                      Subir comprobante
                    </CustomText>
                    <CustomText size="xs" color="grey100" align="center">
                      Toca para seleccionar la captura{'\n'}o foto de tu transferencia
                    </CustomText>
                  </View>
                </TouchableOpacity>
              )}
            </View>

            {/* Submit */}
            <CustomButton
              label="Enviar comprobante"
              onPress={handleSubmit}
              loading={uploading || createPlanMutation.isPending}
              style={{ backgroundColor: theme.brand200 }}
            />

            {/* Pre-submission info */}
            <View style={s.infoRow}>
              <Ionicons name="information-circle-outline" size={rw(16)} color={colors.grey100} />
              <CustomText size="xs" color="grey100" style={{ flex: 1 }}>
                Adjunta la captura o foto de tu comprobante de transferencia. Tu plan será
                revisado y activado en un plazo de 24 horas hábiles.
              </CustomText>
            </View>
          </>
        )}
      </ScrollView>
    </ScreenHeader>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  content: { padding: rw(16), gap: rh(16) },

  // Plan card
  planCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 6,
  },
  planHero: {
    padding: rw(18),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: rw(12),
  },
  priceBadge: { alignItems: 'flex-end' },
  planDetails: { padding: rw(16), gap: rh(10) },
  planRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: rw(8) },
  planLabel:{ flex: 1, color: colors.grey100 },
  planValue:{ flex: 1.5, textAlign: 'right' },

  // Bank card
  bankCard: {
    backgroundColor: colors.green200,
    borderRadius: borderRadius.xl,
    padding: rw(18),
    gap: rh(8),
    elevation: 2,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.10,
    shadowRadius: 4,
  },
  bankHeader:   { flexDirection: 'row', alignItems: 'center', gap: rw(8) },
  bankDivider:  { height: 1, backgroundColor: colors.whiteAlpha25, marginVertical: rh(2) },
  bankRow:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bankLabel:    { flex: 1, opacity: 0.85 },
  bankValueRow: { flexDirection: 'row', alignItems: 'center' },

  // Upload — empty state
  uploadSection: { gap: rh(8) },
  uploadBtn: {
    borderWidth: 2, borderStyle: 'dashed',
    borderRadius: borderRadius.lg, overflow: 'hidden',
  },
  uploadPlaceholder: {
    paddingVertical: rh(32), paddingHorizontal: rw(20),
    justifyContent: 'center', alignItems: 'center', gap: rh(10),
    backgroundColor: colors.white200,
  },
  uploadIconBg: {
    width: rw(56), height: rw(56), borderRadius: rw(28),
    justifyContent: 'center', alignItems: 'center',
  },

  // Upload — attached state
  attachedCard: {
    flexDirection: 'row', alignItems: 'center', gap: rw(14),
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5, borderColor: colors.green200,
    padding: rw(16),
    elevation: 2,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  attachedIcon: {
    width: rw(44), height: rw(44), borderRadius: rw(22),
    backgroundColor: colors.green200,
    justifyContent: 'center', alignItems: 'center',
  },
  changeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: rw(4),
    paddingVertical: rh(6), paddingHorizontal: rw(10),
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },

  // Post-submission
  successBanner: {
    backgroundColor: colors.green200,
    borderRadius: borderRadius.xl,
    padding: rw(20),
    alignItems: 'center',
    gap: rh(10),
    elevation: 2,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 4,
  },
  disclaimerCard: {
    backgroundColor: colors.white200,
    borderRadius: borderRadius.lg,
    padding: rw(18),
    borderLeftWidth: 4,
    borderLeftColor: colors.green200,
  },
  waRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: rw(8), backgroundColor: colors.whatsapp,
    paddingVertical: rh(14), paddingHorizontal: rw(20),
    borderRadius: borderRadius.lg,
  },

  // Pre-submission info
  infoRow: { flexDirection: 'row', gap: rw(8), alignItems: 'flex-start' },

  // Block screen
  blockWrap: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: rw(32), gap: rh(16),
  },
  backBtn: {
    paddingVertical: rh(12), paddingHorizontal: rw(32),
    borderRadius: borderRadius.lg,
    marginTop: rh(8),
  },
});
