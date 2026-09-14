import { borderRadius, colors, rh, rs, rw } from '@/theme';
import { useHeaderTheme, deriveBrandPalette } from '@/theme/ThemeContext';
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { CustomText } from './CustomText';

interface Props {
  title: string;
  subtitle?: string;
  icon?: string;
  showBack?: boolean;
  children: React.ReactNode;
  // Por defecto el header sigue la sucursal ACTIVA global (consistente en
  // toda la app). Una pantalla con su propio filtro de sucursal (ej. Mis
  // Reservas) puede pasar el color de lo que esté filtrando ahora mismo,
  // sin que eso cambie la sucursal activa real.
  accentOverride?: string | null;
  rightAction?: React.ReactNode;
}

export function ScreenHeader({ title, subtitle, icon, showBack = true, children, accentOverride, rightAction }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const headerTheme = useHeaderTheme();
  const theme = accentOverride ? deriveBrandPalette(accentOverride) : headerTheme;

  return (
    <View style={[styles.root, { backgroundColor: theme.brand200 }]}>
      {/* App bar — siempre color de sucursal, consistente con el resto de
          headers de la app (independiente del tipo activo en agendar). */}
      <View style={[styles.appBar, { paddingTop: insets.top + rh(8), backgroundColor: theme.brand200 }]}>
        {!!showBack && (
          <TouchableOpacity
            onPress={() => router.replace('/(client)/dashboard')}
            style={styles.backBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="chevron-back" size={rw(26)} color={colors.white100} />
          </TouchableOpacity>
        )}
        <View style={{ flex: 1 }} />
        {!!rightAction && <View style={styles.rightSlot}>{rightAction}</View>}
      </View>

      {/* Title block */}
      <View style={[styles.titleBlock, { backgroundColor: theme.brand200 }]}>
        {!!icon && (
          <Ionicons name={icon as any} size={rw(28)} color={colors.white100} />
        )}
        <CustomText size="xl" weight="bold" color="white100" align="center">{title}</CustomText>
        {!!subtitle && (
          <CustomText size="sm" color="white200" align="center">{subtitle}</CustomText>
        )}
      </View>

      {/* White content area */}
      <View style={styles.content}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root:       { flex: 1 },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rw(12),
    paddingBottom: rh(8),
  },
  backBtn:    { padding: rw(4), marginRight: rw(8) },
  rightSlot:  { marginLeft: rw(8) },
  titleBlock: {
    alignItems: 'center',
    paddingHorizontal: rw(20),
    paddingVertical: rh(16),
    gap: rh(4),
  },
  content: {
    flex: 1,
    backgroundColor: colors.white100,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
});
