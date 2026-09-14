import { borderRadius, colors, rh, rw } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';
import React from 'react';
import {
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
  View,
} from 'react-native';
import { CustomText } from './CustomText';

interface Props {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'outline' | 'ghost';
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}

export function CustomButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  style,
  textStyle,
  icon,
  fullWidth = true,
}: Props) {
  const theme = useTheme();
  const isDisabled = disabled || loading;

  const bgColor =
    variant === 'primary' ? theme.brand200 : colors.transparent;
  const borderColor =
    variant === 'outline' ? theme.brand200 : colors.transparent;
  const textColor =
    variant === 'primary' ? 'white100' : 'brand200';

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.8}
      style={[
        styles.base,
        { backgroundColor: bgColor, borderColor, width: fullWidth ? '100%' : undefined },
        variant === 'outline' && styles.outline,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.white : theme.brand200} size="small" />
      ) : (
        <View style={styles.row}>
          {!!icon && <View style={styles.iconWrap}>{icon}</View>}
          <CustomText weight="semibold" color={textColor} style={textStyle}>
            {label}
          </CustomText>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: rh(13),
    paddingHorizontal: rw(20),
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: rh(50),
  },
  outline: { borderWidth: 1.5 },
  disabled: { opacity: 0.5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(8),
  },
  iconWrap: { marginRight: rw(2) },
});
