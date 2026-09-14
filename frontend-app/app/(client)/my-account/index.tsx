import { borderRadius, colors, rh, rw } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';
import React, { useRef, useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { CustomText } from '@/components/common/CustomText';
import { S3Image } from '@/components/common/S3Image';
import { AppLoading } from '@/components/common/AppLoading';
import { ImagePickerCropper } from '@/components/common/ImagePickerCropper';
import type { ImagePickerCropperRef } from '@/components/common/ImagePickerCropper';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { useAuthStore } from '@/stores/auth.store';
import { performLogout } from '@/utils/logout';
import { userClassService } from '@/services/userClass.service';
import { userPlanService } from '@/services/userPlan.service';
import { userService } from '@/services/user.service';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <CustomText size="sm" color="grey100" style={styles.infoLabel}>{label}</CustomText>
      <CustomText size="sm" weight="medium" color="black100">{value}</CustomText>
    </View>
  );
}

function formatPlanDate(value?: string | null) {
  if (!value) return 'Por definir';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Por definir';
  return date.toLocaleDateString('es-EC', {
    day:   '2-digit',
    month: 'short',
    year:  'numeric',
  });
}

function formatPlanEndDate(value?: string | null) {
  const formatted = formatPlanDate(value);
  return formatted === 'Por definir' ? formatted : `Hasta ${formatted}`;
}

function PlanDateItem({
  icon,
  label,
  value,
  accent,
  iconColor,
}: {
  icon: IconName;
  label: string;
  value: string;
  accent: string;
  iconColor: keyof typeof colors;
}) {
  return (
    <View style={styles.planDateItem}>
      <View style={[styles.planDateIcon, { backgroundColor: accent }]}>
        <Ionicons name={icon} size={rw(14)} color={colors[iconColor]} />
      </View>
      <View style={styles.planDateText}>
        <CustomText size="xs" color="grey100" align="center">{label}</CustomText>
        <CustomText size="sm" weight="semibold" color="black100" align="center" numberOfLines={2}>
          {value}
        </CustomText>
      </View>
    </View>
  );
}

function MembershipMetric({
  icon,
  label,
  value,
  color = 'brand200',
  accent,
  iconColor,
}: {
  icon: IconName;
  label: string;
  value: string;
  color?: keyof typeof colors;
  accent: string;
  iconColor: keyof typeof colors;
}) {
  return (
    <View style={styles.membershipMetric}>
      <View style={[styles.metricIcon, { backgroundColor: accent }]}>
        <Ionicons name={icon} size={rw(14)} color={colors[iconColor]} />
      </View>
      <CustomText size="xs" color="grey100" align="center">{label}</CustomText>
      <CustomText
        size={value.length > 3 ? 'sm' : '2xl'}
        weight="bold"
        color={color}
        align="center"
        numberOfLines={2}
      >
        {value}
      </CustomText>
    </View>
  );
}

export default function MyAccountPage() {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const theme = useTheme();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoVersion,   setPhotoVersion]   = useState(0);
  const { show } = useSnackBar();
  const cropperRef = useRef<ImagePickerCropperRef>(null);

  const uploadPhoto = async (uri: string) => {
    if (!user) return;
    setUploadingPhoto(true);
    try {
      const url     = await userService.uploadPhoto(uri, user.dniNumber);
      const updated = await userService.update(user.id, { photo: url });
      setUser(updated);
      setPhotoVersion(v => v + 1);
    } catch (e) {
      show(String((e as Error).message ?? e), 'error');
    } finally {
      setUploadingPhoto(false);
      if (Platform.OS === 'web' && uri.startsWith('blob:')) {
        URL.revokeObjectURL(uri);
      }
    }
  };

  const handlePickPhoto = () => {
    if (uploadingPhoto) return;
    cropperRef.current?.pick();
  };

  const { data: classes } = useQuery({
    queryKey: ['userClasses', user?.id],
    queryFn: () => userClassService.getAll(user?.id),
    enabled: !!user?.id,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['userPlans', user?.id],
    queryFn: () => userPlanService.getAll(user?.id),
    enabled: !!user?.id,
  });

  const activePlan  = plans.find((p) => p.status === 'A');
  const currentPlan = activePlan ?? plans.find((p) => p.status === 'I');
  const booked      = classes?.filter((c) => c.status === 'A').length ?? 0;
  // Suma de clases restantes de todos los tipos del plan — esta tarjeta es
  // un resumen a simple vista, el detalle por tipo vive en el dashboard.
  const disponibles = activePlan
    ? activePlan.consumption.reduce((sum, c) => sum + (c.allocatedClasses - c.scheduledClasses), 0)
    : 0;
  const planDescription = currentPlan?.plan.description?.trim()
    || 'Tu plan se encuentra registrado en Curve Pilates.';
  const membershipBadge = activePlan ? 'Activa' : currentPlan ? 'En activación' : 'Sin membresía';
  const membershipStatusText = activePlan
    ? 'Plan listo para reservar'
    : currentPlan
      ? 'Validación en proceso'
      : 'Información pendiente';
  const membershipTitle = currentPlan ? currentPlan.plan.name : 'Sin plan activo';
  const membershipDescription = currentPlan
    ? planDescription
    : 'Aún no tienes un plan activo o en proceso de activación.';
  const membershipHint = activePlan
    ? disponibles > 0
      ? `Aún tienes ${disponibles} ${disponibles === 1 ? 'clase disponible' : 'clases disponibles'} para reservar.`
      : 'Ya usaste todas las clases disponibles de este plan.'
    : currentPlan
      ? 'Estamos preparando tu plan. Cuando esté activo podrás reservar tus clases.'
      : 'Cuando tengas un plan, aquí verás tus reservas, clases disponibles y vigencia.';
  const availableValue = activePlan ? String(disponibles) : currentPlan ? 'Por activar' : 'Pendiente';
  const availableColor: keyof typeof colors = activePlan
    ? disponibles === 0 ? 'red300' : 'green200'
    : currentPlan ? 'orange300' : 'red300';
  const membershipAccent = activePlan
    ? colors.green200
    : currentPlan
      ? colors.orange300
      : colors.red300;
  const membershipAccentText: keyof typeof colors = currentPlan && !activePlan ? 'black100' : 'white100';
  const membershipValueColor: keyof typeof colors = activePlan
    ? 'green200'
    : currentPlan
      ? 'orange300'
      : 'red300';
  const membershipIconName: IconName = activePlan
    ? 'checkmark-circle-outline'
    : currentPlan
      ? 'hourglass-outline'
      : 'information-circle-outline';

  const handleLogout = async () => {
    const handled = await performLogout();
    if (!handled) router.replace('/login');
  };

  if (!user) return <AppLoading fullScreen />;

  return (
    <>
    <ImagePickerCropper
      ref={cropperRef}
      cropMode="square"
      onPick={uploadPhoto}
      onError={(e: Error) => show(e.message, 'error')}
    />
    <ScreenHeader title="Mi Cuenta" subtitle="Información de tu perfil" icon="person-circle-outline">
      <ScrollView contentContainerStyle={styles.content}>
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <TouchableOpacity onPress={handlePickPhoto} activeOpacity={0.8} style={styles.avatarWrapper}>
            {user.photo
              ? <S3Image
                  key={photoVersion}
                  uri={`${user.photo}?v=${photoVersion}`}
                  style={styles.avatar}
                />
              : (
                <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: theme.brand200 }]}>
                  <CustomText size="2xl" weight="bold" color="white100">
                    {user.name[0]}{user.lastname[0]}
                  </CustomText>
                </View>
              )}
            <View style={[styles.avatarEditBadge, { backgroundColor: theme.brand200 }]}>
              {uploadingPhoto
                ? <ActivityIndicator size="small" color={colors.white} />
                : <Ionicons name="camera" size={rw(14)} color={colors.white} />}
            </View>
          </TouchableOpacity>
          <CustomText size="xl" weight="bold" color="black100">
            {user.name} {user.lastname}
          </CustomText>
          <CustomText size="sm" color="grey100">{user.email}</CustomText>
        </View>

        {/* Membership */}
        <View style={[styles.membershipCard, { borderTopColor: membershipAccent }]}>
          <View style={styles.membershipTop}>
            <View style={styles.membershipHeaderLeft}>
              <View style={[styles.membershipIcon, { backgroundColor: membershipAccent }]}>
                <Ionicons
                  name={membershipIconName}
                  size={rw(18)}
                  color={colors[membershipAccentText]}
                />
              </View>
              <View style={styles.membershipHeaderCopy}>
                <CustomText size="sm" weight="semibold" color="brand300">
                  Tu membresía
                </CustomText>
                <CustomText size="xs" color="grey100">
                  {membershipStatusText}
                </CustomText>
              </View>
            </View>
            <View style={[styles.membershipBadge, { backgroundColor: membershipAccent }]}>
              <CustomText size="xs" weight="semibold" color={membershipAccentText} align="center">
                {membershipBadge}
              </CustomText>
            </View>
          </View>

          <View style={[styles.membershipHero, { borderColor: membershipAccent }]}>
            <CustomText size="lg" weight="bold" color="black100" align="center">
              {membershipTitle}
            </CustomText>
            <CustomText size="sm" color="grey100" align="center" style={styles.membershipDescription}>
              {membershipDescription}
            </CustomText>
            <CustomText size="xs" color="brand300" align="center" style={styles.membershipHint}>
              {membershipHint}
            </CustomText>
          </View>

          <View style={styles.membershipMetrics}>
            <MembershipMetric
              icon="calendar-outline"
              label="Agendadas"
              value={String(booked)}
              accent={membershipAccent}
              iconColor={membershipAccentText}
            />
            <MembershipMetric
              icon="ticket-outline"
              label="Disponibles"
              value={availableValue}
              color={availableColor}
              accent={membershipAccent}
              iconColor={membershipAccentText}
            />
          </View>

          {currentPlan ? (
            <View style={styles.planDates}>
              <PlanDateItem
                icon="play-outline"
                label="Inicio"
                value={formatPlanDate(currentPlan.planStart)}
                accent={membershipAccent}
                iconColor={membershipAccentText}
              />
              <PlanDateItem
                icon="calendar-outline"
                label="Vigencia"
                value={formatPlanEndDate(currentPlan.planEnd)}
                accent={membershipAccent}
                iconColor={membershipAccentText}
              />
            </View>
          ) : (
            <View style={styles.noPlanInfo}>
              <Ionicons name="information-circle-outline" size={rw(16)} color={colors[membershipValueColor]} />
              <CustomText size="xs" color="grey100" align="center" style={styles.noPlanInfoText}>
                Este espacio se actualizará automáticamente cuando tu membresía esté activa.
              </CustomText>
            </View>
          )}
        </View>

        {/* Info */}
        <View style={styles.infoCard}>
          <CustomText size="sm" weight="semibold" color="brand300" style={styles.cardTitle}>
            Datos personales
          </CustomText>
          <InfoRow label="Cédula"        value={user.dniNumber} />
          <InfoRow label="Teléfono"      value={user.phone} />
          <InfoRow label="Fecha de nac." value={new Date(user.birthdate).toLocaleDateString('es-EC')} />
          <InfoRow label="Género"        value={user.gender} />
        </View>

        {/* Actions */}
        <View style={styles.actionsCard}>
          {[
            { icon: 'id-card-outline',   label: 'Identificación digital', route: '/(client)/digital-id' },
            { icon: 'cube-outline',      label: 'Ver planes',             route: '/(client)/plans'      },
            { icon: 'nutrition-outline', label: 'Ficha nutricional',      route: '/(client)/nutritional-info' },
          ].map((item) => (
            <TouchableOpacity key={item.label} style={[styles.actionRow, { borderBottomColor: theme.beige100 }]} onPress={() => router.push(item.route as any)}>
              <Ionicons name={item.icon as any} size={rw(20)} color={theme.brand200} />
              <CustomText size="sm" color="black100" style={{ flex: 1 }}>{item.label}</CustomText>
              <Ionicons name="chevron-forward" size={rw(16)} color={colors.grey100} />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={rw(20)} color={colors.red300} />
          <CustomText size="sm" weight="semibold" color="red300">Cerrar sesión</CustomText>
        </TouchableOpacity>
      </ScrollView>
    </ScreenHeader>
    </>
  );
}

const styles = StyleSheet.create({
  content:        { padding: rw(16), gap: rh(14), paddingBottom: rh(24) },
  avatarSection:  { alignItems: 'center', gap: rh(6), paddingTop: rh(8) },
  avatarWrapper:  { position: 'relative' },
  avatar:         { width: rw(90), height: rw(90), borderRadius: rw(45) },
  avatarFallback: { justifyContent: 'center', alignItems: 'center' },
  avatarEditBadge: {
    position: 'absolute', bottom: 0, right: 0,
    width: rw(28), height: rw(28), borderRadius: rw(14),
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: colors.white,
  },
  membershipCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderTopWidth: rh(4),
    padding: rw(16),
    gap: rh(12),
    elevation: 2,
    shadowColor: colors.black, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3,
  },
  membershipTop: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: rw(10),
  },
  membershipHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(10),
    flex: 1,
  },
  membershipIcon: {
    width: rw(40),
    height: rw(40),
    borderRadius: rw(20),
    justifyContent: 'center',
    alignItems: 'center',
  },
  membershipHeaderCopy: {
    flex: 1,
    gap: rh(3),
  },
  membershipBadge: {
    borderRadius: borderRadius.full,
    paddingHorizontal: rw(12),
    paddingVertical: rh(6),
  },
  membershipHero: {
    width: '100%',
    alignItems: 'center',
    gap: rh(7),
    backgroundColor: colors.white200,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    paddingVertical: rh(14),
    paddingHorizontal: rw(14),
  },
  membershipDescription: {
    maxWidth: rw(310),
    lineHeight: rh(18),
  },
  membershipHint: {
    maxWidth: rw(310),
    lineHeight: rh(16),
  },
  membershipMetrics: {
    width: '100%',
    flexDirection: 'row',
    gap: rw(10),
  },
  membershipMetric: {
    flex: 1,
    minHeight: rh(88),
    backgroundColor: colors.white200,
    borderRadius: borderRadius.md,
    paddingVertical: rh(10),
    paddingHorizontal: rw(8),
    alignItems: 'center',
    justifyContent: 'center',
    gap: rh(5),
  },
  metricIcon: {
    width: rw(26),
    height: rw(26),
    borderRadius: rw(13),
    backgroundColor: colors.beige100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  planDates: {
    width: '100%',
    flexDirection: 'row',
    gap: rw(10),
    marginTop: rh(2),
  },
  planDateItem: {
    flex: 1,
    minHeight: rh(72),
    backgroundColor: colors.white200,
    borderRadius: borderRadius.md,
    paddingVertical: rh(10),
    paddingHorizontal: rw(8),
    alignItems: 'center',
    justifyContent: 'center',
    gap: rh(6),
  },
  planDateIcon: {
    width: rw(26),
    height: rw(26),
    borderRadius: rw(13),
    backgroundColor: colors.beige100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  planDateText: {
    alignItems: 'center',
    gap: rh(3),
  },
  noPlanInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rw(8),
    backgroundColor: colors.white200,
    borderRadius: borderRadius.lg,
    paddingVertical: rh(10),
    paddingHorizontal: rw(12),
  },
  noPlanInfoText: {
    flex: 1,
    lineHeight: rh(16),
  },
  infoCard: {
    backgroundColor: colors.white, borderRadius: borderRadius.lg, padding: rw(14), gap: rh(8),
    elevation: 2, shadowColor: colors.black, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3,
  },
  cardTitle:  { marginBottom: rh(4) },
  infoRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoLabel:  { flex: 0.45 },
  actionsCard: {
    backgroundColor: colors.white, borderRadius: borderRadius.lg, overflow: 'hidden',
    elevation: 2, shadowColor: colors.black, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3,
  },
  actionRow: {
    flexDirection: 'row', alignItems: 'center', gap: rw(12),
    padding: rw(14), borderBottomWidth: 1,
  },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: rw(8), padding: rh(14), borderWidth: 1.5, borderColor: colors.red300,
    borderRadius: borderRadius.lg,
  },
});
