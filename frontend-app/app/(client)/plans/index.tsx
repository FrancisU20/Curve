import { borderRadius, colors, rh, rw } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';
import React from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { CustomText } from '@/components/common/CustomText';
import { AppLoading } from '@/components/common/AppLoading';
import { PlanGridSkeleton } from '@/components/common/Skeleton';
import { planService, totalPlanClasses } from '@/services/plan.service';
import { buildWhatsAppUrl } from '@/constants/contact';
import type { Plan } from '@/types';

function PlanCard({ plan }: { plan: Plan }) {
  const router = useRouter();
  const theme = useTheme();
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push({ pathname: '/(client)/payment', params: { planId: plan.id } } as any)}
      activeOpacity={0.85}
    >
      <View style={styles.cardTop}>
        <CustomText size="lg" weight="bold" color="black100">{totalPlanClasses(plan)}</CustomText>
        <CustomText size="xs" color="grey100">clases</CustomText>
      </View>
      <CustomText size="md" weight="semibold" color="black100" align="center" numberOfLines={2}>
        {plan.name}
      </CustomText>
      <View style={[styles.divider, { backgroundColor: theme.beige100 }]} />
      <CustomText size="xl" weight="bold" color="brand200" align="center">
        ${plan.basePrice.toFixed(2)}
      </CustomText>
      <CustomText size="xs" color="grey100" align="center">por mes</CustomText>
      <CustomText size="sm" color="brand300" align="center">
        ${plan.pricePerClass.toFixed(2)} / clase
      </CustomText>
    </TouchableOpacity>
  );
}

export default function PlansPage() {
  const { data: plans, isLoading } = useQuery({
    queryKey: ['plans'],
    queryFn: planService.getAll,
  });

  return (
    <ScreenHeader title="Planes" subtitle="Conoce nuestros planes" icon="cube-outline">
      {isLoading ? (
        <PlanGridSkeleton />
      ) : !plans?.length ? (
        <View style={styles.empty}>
          <CustomText color="grey100" align="center">
            Lo sentimos, no hay planes disponibles. Contáctanos para más información.
          </CustomText>
          <TouchableOpacity
            style={styles.waBtn}
            onPress={() => Linking.openURL(buildWhatsAppUrl('Hola, me gustaría obtener información sobre los planes de Pilates.'))}
          >
            <Ionicons name="logo-whatsapp" size={rw(18)} color={colors.white} />
            <CustomText size="sm" weight="semibold" color="white100">Contactar</CustomText>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.grid}>
          <CustomText size="lg" weight="normal" color="black100" align="center" style={styles.greeting}>
            Hola 👋, selecciona un plan:
          </CustomText>
          <View style={styles.gridRow}>
            {plans.map((plan) => <PlanCard key={plan.id} plan={plan} />)}
          </View>
        </ScrollView>
      )}
    </ScreenHeader>
  );
}

const CARD_W = (rw(375) - rw(48)) / 2;

const styles = StyleSheet.create({
  grid:     { padding: rw(16), paddingTop: rh(20) },
  greeting: { marginBottom: rh(20) },
  gridRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: rw(12), justifyContent: 'center' },
  card: {
    width: CARD_W,
    minWidth: rw(140),
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: rw(14),
    alignItems: 'center',
    gap: rh(6),
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTop:  { alignItems: 'center' },
  divider:  { width: '80%', height: 1, marginVertical: rh(4) },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: rh(16),
    padding: rw(32),
  },
  waBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(8),
    backgroundColor: colors.whatsapp,
    paddingHorizontal: rw(20),
    paddingVertical: rh(12),
    borderRadius: borderRadius.lg,
  },
});
