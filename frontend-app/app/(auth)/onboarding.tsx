import { useRef, useState, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Image, Animated, Easing } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CustomText } from '@/components/common/CustomText';
import { assets } from '@/constants/assets';
import { colors, borderRadius, rw, rh, useResponsive } from '@/theme';

// ─── Constants ────────────────────────────────────────────────────────────────

const PADDING_H_PCT   = 0.05;   // horizontal padding as % of screen width
const IMAGE_RATIO     = 16 / 9; // portrait card: height = width × (16/9)
const IMAGE_MAX_H_PCT = 0.65;   // image never exceeds 65% of safe height
const TOP_SPACE_PCT   = 0.05;   // breathing room at the top
const IMG_TEXT_GAP    = 0.035;  // gap between image and description text
const SECTION_GAP_PCT = 0.04;   // uniform gap: text↔stepper and stepper↔buttons
const FADE_OUT_MS     = 140;    // fade-out duration (ms)
const FADE_IN_MS      = 200;    // fade-in duration (ms)
const SEGMENT_RADIUS  = 2;      // stepper segment corner radius (below borderRadius.sm by design)
const WEB_BTN_WIDTH   = 260;    // fixed button width on web — not device-scaled

const STEPS = [
  {
    source: assets.onboarding.step1,
    text: 'Experimenta los beneficios de nuestros servicios y siente la diferencia',
  },
  {
    source: assets.onboarding.step2,
    text: 'Descubre cómo nuestras rutinas te ayudarán a aumentar tu flexibilidad y fortaleza',
  },
  {
    source: assets.onboarding.step3,
    text: 'Reserva tu primera clase y comienza tu viaje hacia una vida más saludable y equilibrada',
  },
] as const;

// ─── Types ────────────────────────────────────────────────────────────────────

interface StepImageProps {
  source: number; // require() result — local bundled asset
  width: number;
  height: number;
}

interface StepperProps {
  current: number;
  total: number;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ImageSkeleton() {
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.85, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, []);

  return (
    <Animated.View style={[StyleSheet.absoluteFillObject, styles.skeleton, { opacity: pulse }]}>
      <View style={styles.skeletonDots}>
        {[0, 1, 2].map((i) => <View key={i} style={styles.skeletonDot} />)}
      </View>
    </Animated.View>
  );
}

function StepImage({ source, width, height }: StepImageProps) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
  }, [source]);

  return (
    <View style={[styles.imageWrapper, { width, height }]}>
      {!loaded && <ImageSkeleton />}
      <Image
        source={source}
        style={{ width, height }}
        resizeMode="cover"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
      />
    </View>
  );
}

function Stepper({ current, total }: StepperProps) {
  return (
    <View style={styles.stepper}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.stepSegment, { width: i === current ? rw(30) : rw(15) }]} />
      ))}
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function OnboardingPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height, isWeb } = useResponsive();
  const [step, setStep] = useState(0);
  const fade        = useRef(new Animated.Value(1)).current;
  const isAnimating = useRef(false);
  const isMounted   = useRef(true);

  useEffect(() => {
    return () => { isMounted.current = false; };
  }, []);

  const paddingH = width * PADDING_H_PCT;
  const safeH   = height - insets.top - insets.bottom;
  const imageW  = width - paddingH * 2;
  const imageH  = Math.min(imageW * IMAGE_RATIO, safeH * IMAGE_MAX_H_PCT);
  const gap     = safeH * SECTION_GAP_PCT;

  const transition = (next: number) => {
    if (isAnimating.current) return;
    isAnimating.current = true;

    Animated.timing(fade, { toValue: 0, duration: FADE_OUT_MS, useNativeDriver: true }).start(() => {
      if (!isMounted.current) return;
      setStep(next);
      Animated.timing(fade, { toValue: 1, duration: FADE_IN_MS, useNativeDriver: true }).start(() => {
        isAnimating.current = false;
      });
    });
  };

  const goNext = () =>
    step < STEPS.length - 1 ? transition(step + 1) : router.push('/(auth)/register');

  const goBack = () => {
    if (step > 0) transition(step - 1);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingHorizontal: paddingH }]}>

      <View style={{ height: safeH * TOP_SPACE_PCT }} />

      <Animated.View style={{ opacity: fade }}>
        <StepImage source={STEPS[step].source} width={imageW} height={imageH} />
        <View style={{ height: safeH * IMG_TEXT_GAP }} />
        <CustomText size="md" weight="normal" color="black100" align="center" numberOfLines={4}>
          {STEPS[step].text}
        </CustomText>
      </Animated.View>

      <View style={{ height: gap }} />
      <Stepper current={step} total={STEPS.length} />
      <View style={{ height: gap }} />

      <View style={styles.buttons}>
        <TouchableOpacity
          style={[styles.mainBtn, isWeb ? styles.mainBtnWeb : styles.mainBtnMobile]}
          onPress={goNext}
          activeOpacity={0.85}
        >
          <CustomText size="md" weight="semibold" color="white100" align="center">
            Siguiente
          </CustomText>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={step === 0 ? () => router.replace('/login') : goBack}
          activeOpacity={0.7}
        >
          <CustomText size="sm" color="brand200" align="center">
            {step === 0 ? 'Ya dispones de una cuenta, Inicia Sesión' : 'Regresar'}
          </CustomText>
        </TouchableOpacity>
      </View>

      <View style={{ height: gap }} />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white100,
  },
  imageWrapper: {
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    backgroundColor: colors.grey200,
  },
  skeleton: {
    backgroundColor: colors.grey200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  skeletonDots: {
    flexDirection: 'row',
    gap: rw(8),
  },
  skeletonDot: {
    width: rw(10),
    height: rw(10),
    borderRadius: borderRadius.full,
    backgroundColor: colors.white100,
  },
  stepper: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: rw(8),
  },
  stepSegment: {
    height: rh(3),
    borderRadius: SEGMENT_RADIUS,
    backgroundColor: colors.brand200,
  },
  buttons: {
    gap: rw(6),
    alignItems: 'center',
  },
  mainBtn: {
    backgroundColor: colors.brand200,
    paddingVertical: rh(14),
    paddingHorizontal: rw(32),
    borderRadius: borderRadius.xl,
    alignItems: 'center',
  },
  mainBtnMobile: {
    alignSelf: 'stretch',
  },
  mainBtnWeb: {
    width: WEB_BTN_WIDTH,
  },
});
