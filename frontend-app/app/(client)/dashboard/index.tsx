import { useRef, useState, useEffect, useCallback } from 'react';
import {
  View, ScrollView, FlatList, TouchableOpacity, Pressable,
  StyleSheet, Image, Linking, Modal, Animated,
  NativeSyntheticEvent, NativeScrollEvent,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { CustomText } from '@/components/common/CustomText';
import { AppLoading } from '@/components/common/AppLoading';
import { PlanStatusSkeleton } from '@/components/common/Skeleton';
import { PlanTypeSwiper } from '@/components/common/PlanTypeSwiper';
import { BranchTypeSwitcher } from '@/components/common/BranchTypeSwitcher';
import { useAuthStore } from '@/stores/auth.store';
import { performLogout } from '@/utils/logout';
import { userPlanService } from '@/services/userPlan.service';
import { nutritionalInfoService } from '@/services/nutritionalInfo.service';
import { assets } from '@/constants/assets';
import { buildWhatsAppUrl } from '@/constants/contact';
import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';
import type { UserPlan } from '@/types';

// ─── Constants ────────────────────────────────────────────────────────────────

const CARD_W_PCT     = 0.82;   // 82% of width — 18% shows peek of next card
const CARD_H_PCT     = 0.65;   // 65% of safe area height
const AUTO_PLAY_MS   = 3500;

const MENU_ITEMS = [
  { label: 'Agendar Cita',     icon: 'calendar-outline'    as const, image: assets.menu.item1, route: '/(client)/class'       },
  { label: 'Clases Agendadas', icon: 'journal-outline'     as const, image: assets.menu.item2, route: '/(client)/user-class'  },
  { label: 'Contáctanos',      icon: 'chatbubble-outline'     as const, image: assets.menu.item3, route: '/(client)/contact'     },
  { label: 'Mi Cuenta',        icon: 'person-outline'         as const, image: assets.menu.item4, route: '/(client)/my-account'  },
];

const PILL_ITEMS = [
  { icon: 'nutrition-outline' as const, label: 'Nutrición',   route: '/(client)/nutritional-info' as const },
  { icon: 'id-card-outline'   as const, label: 'Mi ID',       route: '/(client)/digital-id'       as const },
];

// ─── Hamburger pill menu ──────────────────────────────────────────────────────

function HamburgerMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router  = useRouter();

  const handleLogout = async () => {
    onClose();
    const handled = await performLogout();
    if (!handled) router.replace('/login');
  };

  const navigate = (route: string) => {
    onClose();
    router.push(route as any);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={pill.overlay} onPress={onClose}>
        <Pressable style={pill.container} onPress={() => {}}>
          {PILL_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={pill.item}
              onPress={() => navigate(item.route)}
              activeOpacity={0.7}
            >
              <Ionicons name={item.icon} size={rw(24)} color={colors.white100} />
              <CustomText size="xs" color="white100" align="center">{item.label}</CustomText>
            </TouchableOpacity>
          ))}

          <View style={pill.divider} />

          <TouchableOpacity style={pill.item} onPress={handleLogout} activeOpacity={0.7}>
            <Ionicons name="log-out-outline" size={rw(24)} color={colors.red300} />
            <CustomText size="xs" color="red300" align="center">Salir</CustomText>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const pill = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.black100Alpha35,
  },
  container: {
    position: 'absolute',
    top: rh(90),
    left: rw(16),
    backgroundColor: colors.black100,
    borderRadius: rw(20),
    paddingVertical: rh(8),
    paddingHorizontal: rw(4),
    gap: rh(2),
    elevation: 12,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: rw(8),
    minWidth: rw(72),
  },
  item: {
    alignItems: 'center',
    gap: rh(3),
    paddingVertical: rh(10),
    paddingHorizontal: rw(10),
    borderRadius: rw(16),
  },
  divider: {
    height: 1,
    backgroundColor: colors.grey200,
    marginHorizontal: rw(8),
  },
});

// ─── Home bar ─────────────────────────────────────────────────────────────────

function HomeBar({ onMenu, onRefresh, isRefreshing }: { onMenu: () => void; onRefresh: () => void; isRefreshing: boolean }) {
  const insets   = useSafeAreaInsets();
  const theme    = useTheme();
  // rw()/rh() estáticos se calculan una sola vez al cargar la página y no
  // reaccionan a un resize en vivo del navegador — el logo se desbordaba
  // (o dejaba un hueco enorme con % + aspectRatio) después de redimensionar
  // sin recargar. useResponsive() sí reacciona en vivo.
  const { rw: liveRw } = useResponsive();
  const rotation = useRef(new Animated.Value(0)).current;
  const animRef  = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (isRefreshing) {
      animRef.current = Animated.loop(
        Animated.timing(rotation, { toValue: 1, duration: 700, useNativeDriver: true })
      );
      animRef.current.start();
    } else {
      animRef.current?.stop();
      rotation.setValue(0);
    }
  }, [isRefreshing]);

  const spin = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={[bar.root, { paddingTop: insets.top + rh(6) }]}>
      <TouchableOpacity onPress={onMenu} style={bar.btn} activeOpacity={0.7}>
        <View style={bar.hamburger}>
          <View style={bar.line} />
          <View style={[bar.line, { width: rw(14) }]} />
          <View style={bar.line} />
        </View>
      </TouchableOpacity>

      <Image
        source={assets.logoRectangle}
        style={[bar.logo, { width: liveRw(270), height: liveRw(70) }]}
        resizeMode="contain"
      />

      <TouchableOpacity onPress={onRefresh} style={bar.btn} activeOpacity={0.7} disabled={isRefreshing}>
        <Animated.View style={{ transform: [{ rotate: spin }] }}>
          <Ionicons name="refresh-outline" size={rw(22)} color={isRefreshing ? theme.brand200 : colors.grey200} />
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
}

const bar = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white100,
    paddingHorizontal: rw(16),
    paddingBottom: rh(10),
  },
  btn:  { padding: rw(6), minWidth: rw(40), alignItems: 'center' },
  // Tamaño real vía useResponsive() (live) en el componente — ver comentario ahí.
  logo: {},
  hamburger: { gap: rh(4), alignItems: 'flex-start' },
  line: {
    width: rw(20), height: rh(2),
    backgroundColor: colors.black100,
    borderRadius: rh(1),
  },
});

// ─── Dots indicator ───────────────────────────────────────────────────────────

function Dots({ count, active }: { count: number; active: number }) {
  const theme = useTheme();
  return (
    <View style={dots.row}>
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={[
            dots.dot,
            { backgroundColor: theme.beige200 },
            i === active && [dots.dotActive, { backgroundColor: theme.brand200 }],
          ]}
        />
      ))}
    </View>
  );
}

const dots = StyleSheet.create({
  row:      { flexDirection: 'row', justifyContent: 'center', gap: rw(6), marginTop: rh(10) },
  dot:      { width: rw(6), height: rw(6), borderRadius: rw(3) },
  dotActive:{ width: rw(18), borderRadius: rw(3) },
});

// ─── Carousel ─────────────────────────────────────────────────────────────────

function MenuCarousel() {
  const router      = useRouter();
  const { width, height } = useResponsive();
  const insets      = useSafeAreaInsets();
  const safeH       = height - insets.top - insets.bottom;
  const CARD_W      = width * CARD_W_PCT;
  const CARD_H      = safeH * CARD_H_PCT;
  const CARD_GAP    = width * 0.03;  // 3% of live width — consistent with CARD_W
  const SNAP        = CARD_W + CARD_GAP;
  const PADDING_H   = (width - CARD_W) / 2;

  const [activeIdx, setActiveIdx] = useState(0);
  const listRef    = useRef<FlatList>(null);
  const timerRef   = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const isMounted  = useRef(true);

  useEffect(() => {
    return () => { isMounted.current = false; };
  }, []);

  const scrollTo = useCallback((index: number) => {
    listRef.current?.scrollToOffset({ offset: index * SNAP, animated: true });
  }, [SNAP]);

  const startAutoPlay = useCallback(() => {
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (!isMounted.current) return;
      setActiveIdx((prev) => {
        const next = (prev + 1) % MENU_ITEMS.length;
        scrollTo(next);
        return next;
      });
    }, AUTO_PLAY_MS);
  }, [scrollTo]);

  useEffect(() => {
    startAutoPlay();
    return () => clearInterval(timerRef.current);
  }, [startAutoPlay]);

  // Fired on native (momentum) and web (drag end) — keeps dots in sync
  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SNAP);
    const clamped = Math.max(0, Math.min(idx, MENU_ITEMS.length - 1));
    setActiveIdx(clamped);
    startAutoPlay(); // reset timer so auto-play doesn't fire immediately after manual swipe
  };

  return (
    <View>
      <FlatList
        ref={listRef}
        data={MENU_ITEMS}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={SNAP}
        snapToAlignment="center"
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: PADDING_H, gap: CARD_GAP }}
        keyExtractor={(item) => item.label}
        onMomentumScrollEnd={onScrollEnd}
        onScrollEndDrag={onScrollEnd}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[carousel.card, { width: CARD_W, height: CARD_H }]}
            onPress={() => router.push(item.route as any)}
            activeOpacity={0.9}
          >
            <Image source={item.image} style={{ width: CARD_W, height: CARD_H }} resizeMode="cover" />
            <View style={carousel.overlay} />
            <View style={carousel.labelRow}>
              <Ionicons name={item.icon} size={rw(16)} color={colors.black100} />
              <CustomText size="sm" weight="semibold" color="black100">{item.label}</CustomText>
            </View>
          </TouchableOpacity>
        )}
      />
      <Dots count={MENU_ITEMS.length} active={activeIdx} />
    </View>
  );
}

const carousel = StyleSheet.create({
  card: {
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.black100Alpha18,
  },
  labelRow: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rw(8),
    backgroundColor: colors.white100Alpha88,
    paddingVertical: rh(12),
    paddingHorizontal: rw(16),
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
  },
});

// ─── Plan status ──────────────────────────────────────────────────────────────

function PlanStatus({ plans, userId }: { plans: UserPlan[]; userId: string }) {
  const router      = useRouter();
  const { width }   = useResponsive();
  const theme       = useTheme();
  const activePlan  = plans.find((p) => p.status === 'A');
  const pendingPlan = plans.find((p) => p.status === 'I');

  // Only query nutritional info when there's a pending plan (avoids unnecessary calls)
  const { data: nutritionalInfo, isLoading: nutrLoading } = useQuery({
    queryKey: ['nutritionalInfo', userId],
    queryFn: () => nutritionalInfoService.getByUser(userId),
    enabled: !!pendingPlan,
    staleTime: 0,
  });

  // ── Active plan: show progress bar (una página por tipo de ejercicio) ───────
  if (activePlan) {
    return (
      <PlanTypeSwiper
        consumption={activePlan.consumption}
        width={width}
        renderPage={(row) => {
          const remaining = row.allocatedClasses - row.scheduledClasses;
          const ratio     = row.allocatedClasses > 0 ? remaining / row.allocatedClasses : 0;
          const low       = ratio <= 0.25;
          const tintColor = low ? colors.red300 : (row.exerciseType?.color ?? theme.brand200);

          return (
            <View style={plan.section}>
              <CustomText size="lg" weight="semibold" style={{ color: tintColor }} align="center">
                {remaining}{' '}
                <CustomText size="sm" weight="normal" color="grey100">de {row.allocatedClasses} clases</CustomText>
              </CustomText>
              <View style={[plan.track, { backgroundColor: theme.beige100 }]}>
                <View style={[plan.fill, {
                  width: `${Math.max(ratio * 100, 2)}%` as any,
                  backgroundColor: tintColor,
                }]} />
              </View>
              <CustomText size="xs" color="grey100" align="center">
                {row.exerciseType?.name ?? 'Cualquier tipo'} disponibles
              </CustomText>
            </View>
          );
        }}
      />
    );
  }

  // ── Pending plan ─────────────────────────────────────────────────────────────
  if (pendingPlan) {
    if (nutrLoading) return <PlanStatusSkeleton />;

    // No nutritional info → prompt to fill it first
    if (!nutritionalInfo) {
      return (
        <View style={plan.section}>
          <View style={[plan.pendingCard, { borderLeftColor: theme.brand300 }]}>
            <Ionicons name="time-outline" size={rw(22)} color={theme.brand300} />
            <CustomText size="sm" weight="semibold" color="brand400" align="center">
              Plan en proceso de activación
            </CustomText>
            <CustomText size="xs" color="grey100" align="center">
              Mientras se activa tu plan, completa tu ficha nutricional.
            </CustomText>
          </View>
          <TouchableOpacity
            style={[plan.fillNutrBtn, { backgroundColor: theme.brand200 }]}
            onPress={() => router.push('/(client)/nutritional-info')}
            activeOpacity={0.85}
          >
            <Ionicons name="nutrition-outline" size={rw(18)} color={colors.white100} />
            <CustomText size="sm" weight="semibold" color="white100">
              Llenar ficha nutricional
            </CustomText>
          </TouchableOpacity>
        </View>
      );
    }

    // Has nutritional info → waiting for admin activation
    return (
      <View style={plan.section}>
        <View style={[plan.pendingCard, { borderLeftColor: theme.brand300 }]}>
          <Ionicons name="hourglass-outline" size={rw(22)} color={theme.brand300} />
          <CustomText size="sm" weight="semibold" color="brand400" align="center">
            Plan en activación
          </CustomText>
          <CustomText size="xs" color="grey100" align="center">
            Estamos verificando tu pago. Te notificaremos cuando esté activo.
          </CustomText>
        </View>
        <TouchableOpacity
          style={plan.whatsapp}
          onPress={() => Linking.openURL(buildWhatsAppUrl('Hola, necesito ayuda con la activación de mi plan.'))}
          activeOpacity={0.8}
        >
          <Ionicons name="logo-whatsapp" size={rw(18)} color={colors.white} />
          <CustomText size="sm" weight="semibold" color="white100">Informar pago</CustomText>
        </TouchableOpacity>
      </View>
    );
  }

  // ── No plan ──────────────────────────────────────────────────────────────────
  return (
    <View style={plan.section}>
      <View style={[plan.pendingCard, { borderLeftColor: theme.brand300 }]}>
        <Ionicons name="cube-outline" size={rw(22)} color={theme.brand300} />
        <CustomText size="sm" weight="semibold" color="brand400" align="center">
          Contrata un plan
        </CustomText>
        <CustomText size="xs" color="grey100" align="center">
          Elige un plan para activar tus beneficios y agendar tus clases.
        </CustomText>
      </View>
      <TouchableOpacity
        style={[plan.viewPlansBtn, { backgroundColor: theme.brand200 }]}
        onPress={() => router.push('/(client)/plans')}
        activeOpacity={0.85}
      >
        <Ionicons name="cube-outline" size={rw(18)} color={colors.white100} />
        <CustomText size="sm" weight="semibold" color="white100">Ver planes</CustomText>
      </TouchableOpacity>
    </View>
  );
}

const plan = StyleSheet.create({
  section: {
    alignItems: 'center',
    paddingHorizontal: rw(32),
    paddingVertical: rh(16),
    gap: rh(10),
  },
  track: {
    width: '100%',
    height: rh(8),
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: borderRadius.full,
  },
  pendingCard: {
    backgroundColor: colors.grey50,
    borderRadius: borderRadius.lg,
    paddingVertical: rh(14),
    paddingHorizontal: rw(20),
    alignItems: 'center',
    gap: rh(6),
    width: '100%',
    borderLeftWidth: 3,
  },
  fillNutrBtn: {
    flexDirection: 'row', alignItems: 'center', gap: rw(8),
    paddingHorizontal: rw(20), paddingVertical: rh(12),
    borderRadius: borderRadius.lg,
  },
  whatsapp: {
    flexDirection: 'row', alignItems: 'center', gap: rw(8),
    backgroundColor: colors.whatsapp,
    paddingHorizontal: rw(20), paddingVertical: rh(12),
    borderRadius: borderRadius.lg,
  },
  acquireRow: { flexDirection: 'row', alignItems: 'center', gap: rw(8) },
  viewPlansBtn: {
    flexDirection: 'row', alignItems: 'center', gap: rw(8),
    paddingHorizontal: rw(24), paddingVertical: rh(12),
    borderRadius: borderRadius.lg,
  },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user } = useAuthStore();
  const theme = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  const { data: plans = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: ['userPlans', user?.id],
    queryFn: async () => {
      try {
        return await userPlanService.getAll(user!.id);
      } catch (error) {
        const message = (error as Error).message ?? '';
        if (message.includes('No se encontraron planes')) return [];
        throw error;
      }
    },
    enabled: !!user?.id,
    staleTime: 0,
  });

  // Refetch every time the screen comes into focus
  // (e.g. returning from payment, plans, or any other screen)
  useFocusEffect(
    useCallback(() => {
      if (user?.id) refetch();
    }, [user?.id, refetch])
  );

  return (
    <View style={styles.root}>
      <HomeBar onMenu={() => setMenuOpen(true)} onRefresh={() => refetch()} isRefreshing={isRefetching} />
      <HamburgerMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />

      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>

        {/* Greeting */}
        <View style={styles.greeting}>
          <View style={styles.greetingRow}>
            <CustomText size="2xl" weight="normal" color="brand400">Hola,</CustomText>
            <CustomText size="2xl" weight="normal" color="brand200"> {user?.name}!</CustomText>
          </View>
          <CustomText size="sm" weight="medium" color="brand400">
            ¿Qué te gustaría hacer hoy?
          </CustomText>
        </View>

        {/* Sucursal / tipo de ejercicio */}
        {!!user && (
          <View style={styles.branchSection}>
            <BranchTypeSwitcher user={user} variant="expanded" />
          </View>
        )}

        {/* Carousel */}
        <View style={styles.carouselSection}>
          <MenuCarousel />
        </View>

        {/* Plan */}
        {isLoading ? (
          <PlanStatusSkeleton />
        ) : isError ? (
          <View style={styles.errorRow}>
            <CustomText size="sm" color="grey100" align="center">
              No se pudo cargar tu plan
            </CustomText>
            <TouchableOpacity onPress={() => refetch()} style={[styles.retryBtn, { borderColor: theme.brand200 }]} activeOpacity={0.8}>
              <CustomText size="sm" weight="semibold" color="brand200">Reintentar</CustomText>
            </TouchableOpacity>
          </View>
        ) : (
          <PlanStatus plans={plans} userId={user?.id ?? ''} />
        )}

        <View style={{ height: rh(16) }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.white100 },
  scroll:  { flex: 1 },
  greeting: {
    paddingHorizontal: rw(20),
    paddingTop: rh(8),
    paddingBottom: rh(4),
    gap: rh(2),
  },
  greetingRow:    { flexDirection: 'row', alignItems: 'center' },
  branchSection:   { paddingTop: rh(10) },
  carouselSection: { paddingTop: rh(12), paddingBottom: rh(4) },
  errorRow: {
    alignItems: 'center', paddingVertical: rh(20), gap: rh(10),
  },
  retryBtn: {
    paddingHorizontal: rw(24), paddingVertical: rh(10),
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
  },
});
