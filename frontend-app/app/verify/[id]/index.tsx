import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CustomText } from '@/components/common/CustomText';
import { S3Image } from '@/components/common/S3Image';
import { AppLoading } from '@/components/common/AppLoading';
import { userService } from '@/services/user.service';
import { tenantService } from '@/services/tenant.service';
import { assets } from '@/constants/assets';
import { colors, borderRadius, rw, rh } from '@/theme';

export default function VerifyMemberPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const { data: member, isLoading, isError } = useQuery({
    queryKey: ['publicMember', id],
    queryFn: () => userService.findPublic(id),
    enabled: !!id,
    retry: false,
  });

  // Sin sesión (se abre desde un QR) — usa el endpoint público de tenants.
  const { data: tenant } = useQuery({
    queryKey: ['currentTenantPublic'],
    queryFn: tenantService.getCurrentPublic,
    staleTime: 5 * 60 * 1000,
  });
  const tenantName = tenant?.name ?? '';

  if (isLoading) return <AppLoading fullScreen />;

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Brand header — neutro, no depende del color de la sucursal */}
      <View style={styles.header}>
        <Image source={assets.logoSquare} style={styles.headerLogo} resizeMode="contain" />
      </View>

      {/* Card */}
      <View style={styles.card}>
        {isError || !member ? (
          <View style={styles.errorBlock}>
            <Ionicons name="alert-circle-outline" size={rw(48)} color={colors.red300} />
            <CustomText size="lg" weight="semibold" color="black100" align="center">
              Miembro no encontrado
            </CustomText>
            <CustomText size="sm" color="grey100" align="center">
              Este enlace no corresponde a un miembro activo{tenantName ? ` de ${tenantName}` : ''}.
            </CustomText>
          </View>
        ) : (
          <>
            {/* Avatar */}
            <View style={styles.avatarWrapper}>
              {member.photo ? (
                <S3Image uri={member.photo} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <CustomText size="4xl" weight="bold" color="white100">
                    {member.name[0]}{member.lastname[0]}
                  </CustomText>
                </View>
              )}
            </View>

            {/* Name */}
            <CustomText size="2xl" weight="bold" color="black100" align="center">
              {member.name} {member.lastname}
            </CustomText>

            <View style={styles.divider} />

            {/* Plan */}
            <View style={styles.infoRow}>
              <Ionicons name="cube-outline" size={rw(18)} color={colors.black100} />
              <CustomText size="sm" color="grey100">Plan:</CustomText>
              <CustomText size="sm" weight="semibold" color="black100">
                {member.activePlan?.name ?? 'Sin plan activo'}
              </CustomText>
            </View>

            {/* Status badge */}
            <View style={[
              styles.statusBadge,
              member.activePlan ? styles.activeBadge : styles.inactiveBadge,
            ]}>
              <Ionicons
                name={member.activePlan ? 'checkmark-circle' : 'close-circle'}
                size={rw(20)}
                color={member.activePlan ? colors.green200 : colors.red300}
              />
              <CustomText
                size="md"
                weight="bold"
                style={{ color: member.activePlan ? colors.green200 : colors.red300 }}
              >
                {member.activePlan ? 'Membresía activa' : 'Membresía inactiva'}
              </CustomText>
            </View>
          </>
        )}
      </View>

      {/* Footer */}
      <CustomText size="xs" color="grey100" align="center" style={styles.footer}>
        Verificación oficial{tenantName ? ` · ${tenantName}` : ''}
      </CustomText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white100,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rh(20),
    paddingHorizontal: rw(24),
  },
  header: {
    width: '100%',
    backgroundColor: colors.black200,
    borderRadius: borderRadius.xl,
    paddingVertical: rh(30),
    paddingHorizontal: rw(20),
    alignItems: 'center',
    gap: rh(2),
  },
  headerLogo: {
    width: '80%',
    maxWidth: rw(300),
    height: rh(110),
    tintColor: colors.white,
  },
  card: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: rw(24),
    alignItems: 'center',
    gap: rh(14),
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  avatarWrapper: { marginBottom: rh(4) },
  avatar: {
    width: rw(150),
    height: rw(150),
    borderRadius: rw(75),
    borderWidth: 4,
    borderColor: colors.grey50,
  },
  avatarFallback: {
    backgroundColor: colors.black200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  divider: { width: '100%', height: 1, backgroundColor: colors.grey50 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(6),
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(8),
    paddingVertical: rh(10),
    paddingHorizontal: rw(20),
    borderRadius: borderRadius.full,
  },
  activeBadge:   { backgroundColor: colors.green200 + '20' },
  inactiveBadge: { backgroundColor: colors.red300 + '20' },
  errorBlock: {
    alignItems: 'center',
    gap: rh(12),
    paddingVertical: rh(16),
  },
  footer: { opacity: 0.6 },
});
