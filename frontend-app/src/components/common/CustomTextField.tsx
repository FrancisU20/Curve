import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';
import React, { useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  TextInputProps,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from './CustomText';

export type FieldType =
  | 'text'
  | 'email'
  | 'password'
  | 'phone'
  | 'phoneIntl'
  | 'number'
  | 'date'
  | 'dni'
  | 'multiline';

interface Props extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  type?: FieldType;
  containerStyle?: ViewStyle;
  inputContainerStyle?: ViewStyle;
  leadingIcon?: React.ComponentProps<typeof Ionicons>['name'];
}

// Strip and format based on field type before bubbling up
function sanitize(text: string, type: FieldType): string {
  switch (type) {
    case 'email':    return text.replace(/\s/g, '');
    case 'password': return text.replace(/\s/g, '');
    case 'dni':      return text.replace(/\D/g, '').slice(0, 10);
    case 'phone':    return text.replace(/\D/g, '').slice(0, 10);
    case 'phoneIntl': {
      const cleaned = text.replace(/[^\d+]/g, '');
      return (cleaned.startsWith('+') ? `+${cleaned.slice(1).replace(/\+/g, '')}` : cleaned.replace(/\+/g, '')).slice(0, 13);
    }
    case 'number':   return text.replace(/\D/g, '');
    default:         return text;
  }
}

export function CustomTextField({
  label,
  error,
  type = 'text',
  containerStyle,
  inputContainerStyle,
  leadingIcon,
  onChangeText,
  autoCapitalize,
  ...props
}: Props) {
  const { fs } = useResponsive();
  const theme = useTheme();
  const [showPassword, setShowPassword] = useState(false);
  const isPassword  = type === 'password';
  const isMultiline = type === 'multiline';

  const keyboardType: TextInputProps['keyboardType'] =
    type === 'email'
      ? 'email-address'
      : type === 'phone' || type === 'phoneIntl'
      ? 'phone-pad'
      : type === 'number' || type === 'dni'
      ? 'numeric'
      : 'default';

  // Smart default: no-auto-cap for fields where case doesn't apply
  const defaultCapitalize: TextInputProps['autoCapitalize'] =
    type === 'email' || type === 'password' || type === 'dni' ||
    type === 'phone' || type === 'phoneIntl' || type === 'number' || type === 'date'
      ? 'none'
      : 'sentences';

  const handleChange = (text: string) => {
    onChangeText?.(sanitize(text, type));
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {!!label && (
        <CustomText size="sm" weight="medium" color="brand300" style={styles.label}>
          {label}
        </CustomText>
      )}
      <View style={[styles.inputRow, { borderColor: theme.beige100 }, inputContainerStyle, !!error && styles.inputError]}>
        {leadingIcon && <Ionicons name={leadingIcon} size={22} color={colors.grey100} style={styles.leadingIcon} />}
        <TextInput
          {...props}
          accessibilityLabel={props.accessibilityLabel ?? label}
          onChangeText={handleChange}
          secureTextEntry={isPassword && !showPassword}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize ?? defaultCapitalize}
          multiline={isMultiline}
          numberOfLines={isMultiline ? 4 : 1}
          style={[styles.input, isMultiline && styles.multiline, { fontSize: Math.max(fs(14), 16) }, { outlineStyle: 'none' } as any]}
          placeholderTextColor={colors.grey100}
        />
        {isPassword && (
          <TouchableOpacity onPress={() => setShowPassword((v) => !v)} style={styles.icon} accessibilityRole="button" accessibilityLabel={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}>
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={rw(20)}
              color={colors.grey100}
            />
          </TouchableOpacity>
        )}
      </View>
      {!!error && (
        <CustomText size="xs" color="red300" style={styles.errorText}>
          {error}
        </CustomText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: rh(4) },
  label: { marginBottom: rh(2) },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: borderRadius.md,
    paddingHorizontal: rw(14),
    backgroundColor: colors.white,
    minHeight: rh(50),
  },
  inputError:  { borderColor: colors.red300 },
  input: {
    flex: 1,
    color: colors.black100,
    paddingVertical: rh(10),
    fontFamily: 'Montserrat_400Regular',
  },
  multiline: {
    height: rh(100),
    textAlignVertical: 'top',
  },
  leadingIcon: { marginRight: rw(12) },
  icon: { padding: rw(4) },
  errorText: { marginTop: rh(2) },
});
