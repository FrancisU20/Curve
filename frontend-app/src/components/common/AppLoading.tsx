import React from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { colors } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';

interface Props {
  fullScreen?: boolean;
}

export function AppLoading({ fullScreen = false }: Props) {
  const theme = useTheme();
  if (fullScreen) {
    return (
      <View style={styles.fullScreen}>
        <ActivityIndicator size="large" color={theme.brand200} />
      </View>
    );
  }
  return <ActivityIndicator size="small" color={theme.brand200} />;
}

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white100,
  },
});
