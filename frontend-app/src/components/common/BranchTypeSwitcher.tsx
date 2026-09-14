import { useEffect, useRef } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from './CustomText';
import { useSnackBar } from './CustomSnackBar';
import { branchService } from '@/services/branch.service';
import { userPlanService } from '@/services/userPlan.service';
import { useBranchStore } from '@/stores/branch.store';
import { withAlpha } from '@/theme/colorMath';
import { useTheme } from '@/theme/ThemeContext';
import { borderRadius, colors, rh, rw } from '@/theme';
import type { User, ClientBranchSummary } from '@/types';

interface Props {
  user: User;
  variant?: 'expanded' | 'compact';
  // Compacto: se centra y se limita a este ancho para alinearse con el
  // resto del contenido de la pantalla (ej. class/index.tsx usa 720px en
  // web) en vez de quedar pegado al borde izquierdo del contenedor.
  maxWidth?: number;
}

// Selector premium de sucursal + tipo de ejercicio del módulo cliente.
// - Sucursal: siempre visible, tarjetas horizontales con el color de marca.
// - Tipo de ejercicio: solo aparece si la sucursal activa tiene 2+ tipos
//   activos. Con 1 solo tipo se identifica con un chip fijo (sin selector,
//   porque no hay nada que elegir). Los tipos no cubiertos por el plan de
//   la clienta se atenúan con un aviso para mejorar el plan.
export function BranchTypeSwitcher({ user, variant = 'expanded', maxWidth }: Props) {
  const router = useRouter();
  const { show } = useSnackBar();
  const theme = useTheme();
  const compact = variant === 'compact';

  const { data: branches = [], isLoading } = useQuery({
    queryKey: ['branchSummary'],
    queryFn: branchService.getClientSummary,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['userPlans', user.id],
    queryFn: () => userPlanService.getAll(user.id),
  });

  const {
    selectedBranchId,
    selectedExerciseTypeId,
    initFromUser,
    selectBranch,
    selectExerciseType,
  } = useBranchStore();

  useEffect(() => {
    if (branches.length) initFromUser(user.id, user.activeBranchId, branches);
  }, [branches, user.id, user.activeBranchId, initFromUser]);

  const selectedBranch = branches.find((b: ClientBranchSummary) => b.id === selectedBranchId);

  const activePlan = plans.find((p) => p.status === 'A');
  const hasSharedPool = activePlan?.consumption.some((c) => c.exerciseType === null) ?? false;
  const coveredTypeIds = new Set(
    activePlan?.consumption.filter((c) => c.exerciseType !== null).map((c) => c.exerciseType!.id) ?? [],
  );
  // Sin plan activo o con plan maestro no hay nada que atenuar — todo se ve
  // disponible por igual (el maestro cubre cualquier tipo).
  const restrictByPlan = !!activePlan && !hasSharedPool;

  // Cross-fade del bloque de tipos al cambiar de sucursal.
  const typeFade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    typeFade.setValue(0);
    Animated.timing(typeFade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [selectedBranchId, typeFade]);

  if (isLoading) {
    return <View style={[styles.skeleton, compact && styles.skeletonCompact]} />;
  }
  if (!branches.length) return null;

  const handleSelectBranch = (branch: ClientBranchSummary) => {
    if (branch.id === selectedBranchId) return;
    selectBranch(user.id, branch.id, branches);
    if (!branch.exerciseTypes.some((t) => t.hasUpcomingClasses)) {
      show(`${branch.name} aún no tiene clases cargadas — vuelve pronto`, 'info');
    }
  };

  const handleSelectType = (typeId: string, color: string | null, covered: boolean) => {
    if (!covered) {
      const type = selectedBranch?.exerciseTypes.find((t) => t.id === typeId);
      show(`Tu plan no incluye ${type?.name ?? 'este tipo'} — mejora tu plan para acceder`, 'info');
      return;
    }
    selectExerciseType(typeId, color);
  };

  return (
    <View style={[compact ? styles.wrapCompact : styles.wrap, compact && !!maxWidth && { maxWidth, alignSelf: 'center', width: '100%' }]}>
      {!compact && (
        <CustomText size="xs" weight="semibold" color="grey100" style={styles.label}>
          TU SUCURSAL
        </CustomText>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          compact ? styles.branchRowCompact : styles.branchRow,
          compact && styles.branchRowCompactCenter,
        ]}
      >
        {branches.map((branch: ClientBranchSummary) => {
          const active = branch.id === selectedBranchId;
          const accent = branch.color ?? colors.brand200;
          const reservable = branch.exerciseTypes.some((t) => t.hasUpcomingClasses);

          return (
            <TouchableOpacity
              key={branch.id}
              activeOpacity={0.85}
              onPress={() => handleSelectBranch(branch)}
              style={[
                compact ? cardStyles.compact : cardStyles.card,
                { borderColor: active ? accent : theme.beige100 },
                active && { backgroundColor: withAlpha(accent, '14', theme.beige100) },
                active && !compact && cardStyles.cardActivePadding,
              ]}
            >
              {active && compact && (
                <Ionicons name="checkmark-circle" size={rw(14)} color={accent} />
              )}
              <CustomText
                size={compact ? 'sm' : 'sm'}
                weight={active ? 'bold' : 'semibold'}
                color={active ? 'black100' : 'brand400'}
                numberOfLines={1}
              >
                {branch.name}
              </CustomText>
              {active && !compact && (
                <View style={[cardStyles.checkDot, { backgroundColor: accent }]}>
                  <Ionicons name="checkmark" size={rw(11)} color={colors.white100} />
                </View>
              )}
              {!compact && (
                <View style={cardStyles.statusRow}>
                  <View
                    style={[
                      cardStyles.statusDot,
                      { backgroundColor: reservable ? colors.green200 : theme.beige200 },
                    ]}
                  />
                  <CustomText size="xs" color="grey100">
                    {reservable ? 'Reservable' : 'Próximamente'}
                  </CustomText>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {selectedBranch && selectedBranch.exerciseTypes.length > 1 && (
        <Animated.View
          style={[
            compact ? styles.typeRowCompact : styles.typeRow,
            compact && styles.typeRowCompactCenter,
            { opacity: typeFade },
          ]}
        >
          {selectedBranch.exerciseTypes.map((type) => {
            const active = type.id === selectedExerciseTypeId;
            const covered = !restrictByPlan || coveredTypeIds.has(type.id);
            const accent = type.color ?? theme.brand200;

            return (
              <TouchableOpacity
                key={type.id}
                activeOpacity={0.85}
                onPress={() => handleSelectType(type.id, type.color, covered)}
                style={[
                  compact ? chipStyles.compact : chipStyles.chip,
                  active && covered
                    ? { backgroundColor: accent, borderColor: accent }
                    : { borderColor: covered ? withAlpha(accent, '55', theme.beige200) : theme.beige200 },
                  !covered && { opacity: 0.5 },
                ]}
              >
                <View style={[chipStyles.dot, { backgroundColor: accent }]} />
                <CustomText
                  size="xs"
                  weight={active && covered ? 'bold' : 'medium'}
                  color={active && covered ? 'white100' : 'brand400'}
                >
                  {type.name}
                </CustomText>
                {!type.hasUpcomingClasses && (
                  <CustomText size="xs" color={active && covered ? 'white100' : 'grey100'}>
                    · Pronto
                  </CustomText>
                )}
                {!covered && (
                  <Ionicons name="lock-closed-outline" size={rw(10)} color={colors.grey100} />
                )}
              </TouchableOpacity>
            );
          })}
        </Animated.View>
      )}

      {selectedBranch && selectedBranch.exerciseTypes.length === 1 && (
        <View style={[compact ? styles.singleTypeRowCompact : styles.singleTypeRow, compact && styles.singleTypeRowCompactCenter]}>
          <View
            style={[
              chipStyles.staticChip,
              { borderColor: withAlpha(selectedBranch.exerciseTypes[0].color ?? theme.brand200, '55', theme.beige200) },
            ]}
          >
            <View
              style={[
                chipStyles.dot,
                { backgroundColor: selectedBranch.exerciseTypes[0].color ?? theme.brand200 },
              ]}
            />
            <CustomText size="xs" weight="semibold" color="brand400">
              {selectedBranch.exerciseTypes[0].name}
            </CustomText>
          </View>
        </View>
      )}

      {restrictByPlan && selectedBranch?.exerciseTypes.some((t) => !coveredTypeIds.has(t.id)) && (
        <TouchableOpacity
          style={[styles.upgradeBanner, compact && { alignSelf: 'center' }]}
          activeOpacity={0.8}
          onPress={() => router.push('/(client)/plans')}
        >
          <Ionicons name="sparkles-outline" size={rw(13)} color={colors.gold100} />
          <CustomText size="xs" weight="semibold" color="brand400">
            Mejora tu plan para acceder a más tipos de clase
          </CustomText>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: rh(8), paddingHorizontal: rw(20), marginBottom: rh(4) },
  wrapCompact: { gap: rh(8), paddingHorizontal: rw(16), paddingVertical: rh(12) },
  label: { letterSpacing: 0.5 },

  branchRow: { gap: rw(10), paddingRight: rw(20) },
  branchRowCompact: { gap: rw(10) },
  branchRowCompactCenter: { flexGrow: 1, justifyContent: 'center' },

  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rw(8), marginTop: rh(2) },
  typeRowCompact: { flexDirection: 'row', flexWrap: 'wrap', gap: rw(8), marginTop: rh(4) },
  typeRowCompactCenter: { justifyContent: 'center' },
  singleTypeRow: { flexDirection: 'row', marginTop: rh(2) },
  singleTypeRowCompact: { flexDirection: 'row', marginTop: rh(4) },
  singleTypeRowCompactCenter: { justifyContent: 'center' },

  upgradeBanner: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    backgroundColor: colors.gold100 + '15',
    paddingHorizontal: rw(12), paddingVertical: rh(8),
    borderRadius: borderRadius.lg,
    marginTop: rh(2),
  },

  skeleton: {
    height: rh(72), marginHorizontal: rw(20), marginBottom: rh(4),
    backgroundColor: colors.grey50, borderRadius: borderRadius.xl, opacity: 0.5,
  },
  skeletonCompact: { height: rh(56), marginHorizontal: rw(16), marginVertical: rh(12) },
});

const cardStyles = StyleSheet.create({
  card: {
    minWidth: rw(128),
    borderWidth: 1.5,
    borderRadius: borderRadius.xl,
    paddingHorizontal: rw(14),
    paddingVertical: rh(12),
    backgroundColor: colors.white,
    gap: rh(4),
  },
  compact: {
    borderWidth: 1.5,
    borderRadius: borderRadius.full,
    paddingHorizontal: rw(16),
    paddingVertical: rh(10),
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(7),
  },
  checkDot: {
    position: 'absolute', top: rh(8), right: rw(8),
    width: rw(16), height: rw(16), borderRadius: rw(8),
    justifyContent: 'center', alignItems: 'center',
  },
  cardActivePadding: {
    paddingRight: rw(30),
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: rw(5) },
  statusDot: { width: rw(6), height: rw(6), borderRadius: rw(3) },
});

const chipStyles = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    borderWidth: 1.5, borderRadius: borderRadius.full,
    paddingHorizontal: rw(12), paddingVertical: rh(7),
  },
  compact: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    borderWidth: 1.5, borderRadius: borderRadius.full,
    paddingHorizontal: rw(14), paddingVertical: rh(8),
  },
  staticChip: {
    flexDirection: 'row', alignItems: 'center', gap: rw(6),
    borderWidth: 1.5, borderRadius: borderRadius.full,
    paddingHorizontal: rw(12), paddingVertical: rh(7),
    backgroundColor: colors.white,
  },
  dot: { width: rw(7), height: rw(7), borderRadius: rw(4) },
});
