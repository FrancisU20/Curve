import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from './CustomText';
import { colors, spacing } from '@/theme';

interface Props {
  message?: string;
}

export function AppEmptyData({ message = 'No hay datos disponibles' }: Props) {
  return (
    <View style={styles.container}>
      <Ionicons name="file-tray-outline" size={48} color={colors.beige200} />
      <CustomText color="grey100" align="center" style={styles.text}>
        {message}
      </CustomText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  text: {
    marginTop: spacing.sm,
  },
});
