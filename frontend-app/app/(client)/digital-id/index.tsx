import React from 'react';
import { View, StyleSheet, Image, Share, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { CustomAppBar } from '@/components/common/CustomAppBar';
import { CustomText } from '@/components/common/CustomText';
import { S3Image } from '@/components/common/S3Image';
import { CustomButton } from '@/components/common/CustomButton';
import { AppLoading } from '@/components/common/AppLoading';
import { DigitalIdSkeleton } from '@/components/common/Skeleton';
import { useSnackBar } from '@/components/common/CustomSnackBar';
import { userPlanService } from '@/services/userPlan.service';
import { useAuthStore } from '@/stores/auth.store';
import { colors, spacing, borderRadius } from '@/theme';

export default function DigitalIdPage() {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { show } = useSnackBar();

  const handleShare = async () => {
    if (!user) return;
    const text = `${user.name} ${user.lastname} — Miembro de Curve Pilates Studio\nCédula: ${user.dniNumber}`;
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Identificación Digital – Curve Pilates', text });
      } else {
        await navigator.clipboard.writeText(text);
        show('Información copiada al portapapeles', 'info');
      }
    } else {
      await Share.share({ message: text });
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
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <CustomAppBar title="Identificación Digital" />
      <View style={styles.content}>
        {isLoading ? (
          <DigitalIdSkeleton />
        ) : (
          <View style={styles.idCard}>
            {/* Header */}
            <View style={styles.cardHeader}>
              <CustomText size="lg" weight="bold" color="white100" align="center">CURVE</CustomText>
              <CustomText size="xs" color="white200" align="center">PILATES STUDIO</CustomText>
            </View>

            {/* Avatar */}
            <View style={styles.avatarSection}>
              {user.photo ? (
                <S3Image uri={user.photo} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <CustomText size="3xl" weight="bold" color="white100">
                    {user.name.charAt(0)}{user.lastname.charAt(0)}
                  </CustomText>
                </View>
              )}
            </View>

            {/* Info */}
            <View style={styles.infoSection}>
              <CustomText size="xl" weight="bold" color="black100" align="center">
                {user.name} {user.lastname}
              </CustomText>
              <CustomText size="sm" color="grey100" align="center">{user.email}</CustomText>

              <View style={styles.divider} />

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
                  {activePlan ? 'Miembro activo' : 'Sin membresía activa'}
                </CustomText>
              </View>
            </View>
          </View>
        )}

        <CustomButton
          label="Compartir identificación"
          onPress={handleShare}
          variant="outline"
          style={styles.shareBtn}
          icon={<Ionicons name="share-outline" size={18} color={colors.beige200} />}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white100 },
  content: { flex: 1, padding: spacing.lg, gap: spacing.lg },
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
    backgroundColor: colors.beige200,
    padding: spacing.lg,
    paddingBottom: 40,
  },
  avatarSection: {
    alignItems: 'center',
    marginTop: -36,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: colors.white,
  },
  avatarPlaceholder: {
    backgroundColor: colors.brown300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoSection: { padding: spacing.lg, gap: spacing.md },
  divider: { height: 1, backgroundColor: colors.beige100 },
  infoGrid: { gap: spacing.md },
  infoCell: { gap: 2 },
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
  activeBadge: { backgroundColor: colors.green200 + '15' },
  inactiveBadge: { backgroundColor: colors.red300 + '15' },
  shareBtn: {},
});
