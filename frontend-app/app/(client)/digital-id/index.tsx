import React from 'react';
import { View, ScrollView, Image, StyleSheet, Share, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'react-native-qrcode-svg';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { CustomText } from '@/components/common/CustomText';
import { S3Image } from '@/components/common/S3Image';
import { CustomButton } from '@/components/common/CustomButton';
import { AppLoading } from '@/components/common/AppLoading';
import { DigitalIdSkeleton } from '@/components/common/Skeleton';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { userPlanService } from '@/services/userPlan.service';
import { tenantService } from '@/services/tenant.service';
import { FRONTEND_URL } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';
import { assets } from '@/constants/assets';
import { colors, spacing, borderRadius, rw, rh } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';

export default function DigitalIdPage() {
  const { user } = useAuthStore();
  const { show } = useSnackBar();
  const theme = useTheme();

  const { data: tenant } = useQuery({
    queryKey: ['currentTenant'],
    queryFn: tenantService.getCurrent,
    staleTime: 5 * 60 * 1000,
  });
  const tenantName = tenant?.name ?? '';

  const verifyUrl = user ? `${FRONTEND_URL}/verify/${user.id}` : '';

  const handleShare = async () => {
    if (!user) return;
    const message = `Verificar membresía de ${user.name} ${user.lastname} en ${tenantName}:\n${verifyUrl}`;

    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: `Identificación Digital – ${tenantName}`, url: verifyUrl, text: message });
      } else {
        await navigator.clipboard.writeText(verifyUrl);
        show('Enlace copiado al portapapeles', 'info');
      }
    } else {
      await Share.share({ message });
    }
  };

  const { data: plans, isLoading } = useQuery({
    queryKey: ['userPlans', user?.id],
    queryFn: () => userPlanService.getAll(user?.id),
    enabled: !!user?.id,
  });

  const activePlan = plans?.find((p) => p.status === 'A');

  if (!user) return <AppLoading fullScreen />;

  return (
    <ScreenHeader title="Identificación Digital" subtitle="Tu carnet digital de socio">
      {/* ScrollView evita que el botón quede detrás de la ClientNavBar */}
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <DigitalIdSkeleton />
        ) : (
          <View style={styles.idCard}>
            {/* ── Header ── */}
            <View style={styles.cardHeader}>
              <Image source={assets.logoSquare} style={styles.cardLogo} resizeMode="contain" />
            </View>

            {/* ── Avatar ── */}
            <View style={styles.avatarSection}>
              {user.photo ? (
                <S3Image uri={user.photo} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder, { backgroundColor: colors.black200 }]}>
                  <CustomText size="4xl" weight="bold" color="white100">
                    {user.name.charAt(0)}{user.lastname.charAt(0)}
                  </CustomText>
                </View>
              )}
            </View>

            {/* ── Info ── */}
            <View style={styles.infoSection}>
              <CustomText size="xl" weight="bold" color="black100" align="center">
                {user.name} {user.lastname}
              </CustomText>
              <CustomText size="sm" color="grey100" align="center">{user.email}</CustomText>

              <View style={[styles.divider, { backgroundColor: colors.grey50 }]} />

              <View style={styles.infoGrid}>
                {[
                  ['DNI', user.dniNumber],
                  ['Teléfono', user.phone],
                  ['Plan activo', activePlan ? activePlan.plan.name : 'Sin plan'],
                ].map(([label, value]) => (
                  <View key={label} style={styles.infoCell}>
                    <CustomText size="xs" color="grey100">{label}</CustomText>
                    <CustomText size="sm" weight="semibold" color="black100">{value}</CustomText>
                  </View>
                ))}
              </View>

              <View style={[styles.statusBadge, activePlan ? styles.activeBadge : styles.inactiveBadge]}>
                <Ionicons
                  name={activePlan ? 'checkmark-circle' : 'close-circle'}
                  size={16}
                  color={activePlan ? colors.green200 : colors.red300}
                />
                <CustomText
                  size="sm"
                  weight="semibold"
                  style={{ color: activePlan ? colors.green200 : colors.red300 }}
                >
                  {activePlan ? 'Membresía activa' : 'Membresía inactiva'}
                </CustomText>
              </View>
            </View>

            {/* ── QR Footer ── */}
            <View style={styles.qrFooter}>
              <View style={styles.qrBox}>
                <QRCode
                  value={verifyUrl}
                  size={rw(96)}
                  color={colors.black200}
                  backgroundColor={colors.white}
                />
              </View>
              <View style={styles.qrTextBlock}>
                <CustomText size="xs" weight="semibold" color="white100">
                  Verificación de membresía
                </CustomText>
                <CustomText size="xs" color="whiteAlpha70" style={styles.qrSubtext}>
                  Escanea el QR para confirmar{'\n'}la membresía activa
                </CustomText>
              </View>
            </View>
          </View>
        )}

        <CustomButton
          label="Compartir identificación"
          onPress={handleShare}
          variant="outline"
          icon={<Ionicons name="share-outline" size={18} color={theme.brand200} />}
        />
      </ScrollView>
    </ScreenHeader>
  );
}

const styles = StyleSheet.create({
  // paddingBottom: rh(90) cubre la ClientNavBar (rh(74)) + margen extra
  content:   { padding: spacing.lg, gap: spacing.lg, paddingBottom: rh(90) },
  idCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  cardHeader: {
    backgroundColor: colors.black200,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.md,
    paddingBottom: 64,
    alignItems: 'center',
  },
  cardLogo: {
    width: '82%',
    maxWidth: rw(320),
    height: rh(120),
    tintColor: colors.white,
  },
  avatarSection: {
    alignItems: 'center',
    marginTop: -60,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 4,
    borderColor: colors.white,
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoSection:  { padding: spacing.lg, gap: spacing.md },
  divider:      { height: 1 },
  infoGrid:     { gap: spacing.md },
  infoCell:     { gap: 2 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    alignSelf: 'center',
  },
  activeBadge:   { backgroundColor: colors.green200 + '15' },
  inactiveBadge: { backgroundColor: colors.red300 + '15' },
  qrFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(14),
    paddingHorizontal: rw(20),
    paddingVertical: rh(16),
    backgroundColor: colors.black200,
  },
  qrBox: {
    padding: rw(6),
    backgroundColor: colors.white,
    borderRadius: rw(8),
  },
  qrTextBlock: { flex: 1, gap: rh(4) },
  qrSubtext:   { lineHeight: rh(16) },
});
