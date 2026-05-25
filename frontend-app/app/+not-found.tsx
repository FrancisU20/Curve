import { View, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { assets } from '@/constants/assets';
import { colors, borderRadius, rw, rh } from '@/theme';

const GRADIENT_COLORS = [colors.brown400, colors.brown300, colors.brown200, colors.beige200] as const;

export default function NotFoundScreen() {
  const router  = useRouter();
  const insets  = useSafeAreaInsets();

  return (
    <LinearGradient colors={GRADIENT_COLORS} style={styles.gradient}>
      <View style={[styles.container, { paddingTop: insets.top + rh(24), paddingBottom: insets.bottom + rh(24) }]}>

        <Image source={assets.logoRectangle} style={styles.logo} resizeMode="contain" />

        <View style={styles.card}>
          <Ionicons name="map-outline" size={56} color={colors.beige200} />

          <View style={styles.textGroup}>
            <CustomText size="4xl" weight="bold" color="brown400" align="center">
              404
            </CustomText>
            <CustomText size="lg" weight="semibold" color="black100" align="center">
              Página no encontrada
            </CustomText>
            <CustomText size="sm" color="grey100" align="center">
              La dirección que ingresaste no existe o fue movida.
            </CustomText>
          </View>

          <TouchableOpacity style={styles.btn} onPress={() => router.replace('/')} activeOpacity={0.85}>
            <Ionicons name="arrow-back-outline" size={18} color={colors.white100} />
            <CustomText size="md" weight="semibold" color="white100">Volver al inicio</CustomText>
          </TouchableOpacity>
        </View>

      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient:  { flex: 1 },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: rw(24),
    gap: rh(32),
  },
  logo: {
    width: rw(160),
    height: rh(60),
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.white100,
    borderRadius: borderRadius.lg,
    padding: rw(28),
    alignItems: 'center',
    gap: rh(20),
    shadowColor: colors.black100,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: rw(7),
    elevation: 8,
  },
  textGroup: {
    gap: rh(8),
    alignItems: 'center',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rw(8),
    backgroundColor: colors.brown200,
    paddingVertical: rh(13),
    paddingHorizontal: rw(24),
    borderRadius: borderRadius.lg,
    width: '100%',
    minHeight: rh(50),
  },
});
