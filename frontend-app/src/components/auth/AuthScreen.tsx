import type { PropsWithChildren } from 'react';
import { Image, ImageBackground, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { assets } from '@/constants/assets';
import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';

const OVERLAY = [colors.transparent, colors.blackAlpha20, colors.black100Alpha35] as const;

/** Presentación compartida del acceso y del flujo de registro. */
export function AuthScreen({ children }: PropsWithChildren) {
  const insets = useSafeAreaInsets();
  const { width, height } = useResponsive();
  const safeHeight = height - insets.top - insets.bottom;

  return (
    <ImageBackground source={assets.loginStudio} style={styles.flex} resizeMode="cover">
      <LinearGradient colors={OVERLAY} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {
              paddingTop: insets.top + (width < 768 ? Math.max(160, safeHeight * 0.32) : 48),
              paddingBottom: insets.bottom + 28,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.card, { width: Math.min(width * 0.9, 480) }]}>
            <Image
              source={assets.logoRectangle}
              style={[styles.logo, { height: width < 768 ? 78 : 94 }]}
              resizeMode="contain"
              accessibilityLabel="Curve Pilates Studio"
            />
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

export const authControlStyles = StyleSheet.create({
  field: {
    backgroundColor: colors.white,
    borderColor: colors.grey150,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    minHeight: rh(50),
  },
  button: { backgroundColor: colors.grey200, marginTop: 4 },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: rw(16) },
  card: {
    backgroundColor: colors.white100,
    borderRadius: borderRadius.lg,
    padding: rw(25),
    gap: 10,
    shadowColor: colors.black100,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: rw(7),
    elevation: 8,
  },
  logo: { width: '65%', alignSelf: 'center', marginTop: 10, marginBottom: 12 },
});
