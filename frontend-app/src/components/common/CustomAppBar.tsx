import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { CustomText } from './CustomText';
import { colors, rw, rh } from '@/theme';
import { useHeaderTheme } from '@/theme/ThemeContext';

interface Props {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}

export function CustomAppBar({ title, showBack = true, onBack, rightAction }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useHeaderTheme();

  const handleBack = onBack ?? (() => router.replace('/(client)/dashboard'));

  return (
    <View style={[styles.container, { paddingTop: insets.top + rh(10), borderBottomColor: theme.beige100 }]}>
      <View style={styles.row}>
        {showBack ? (
          <TouchableOpacity
            onPress={handleBack}
            style={styles.sideBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="chevron-back" size={rw(26)} color={colors.black100} />
          </TouchableOpacity>
        ) : (
          <View style={styles.sideBtn} />
        )}

        <CustomText size="lg" weight="semibold" color="black100" style={styles.title} numberOfLines={1}>
          {title}
        </CustomText>

        <View style={styles.sideBtn}>
          {rightAction}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white100,
    paddingBottom: rh(10),
    borderBottomWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rw(8),
  },
  sideBtn: {
    width: rw(40),
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: rh(36),
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
});
