import React, { useEffect, useRef, useState } from 'react';
import { Platform, View, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from '@/components/common/CustomText';
import { borderRadius, colors, rh, rw, useResponsive } from '@/theme';

interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
}

export function AdminSearchBar({ value, onChange, placeholder = 'Buscar...', hint }: Props) {
  const { fs } = useResponsive();
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  // Atajo ⌘K / Ctrl+K en web — enfoca el buscador desde cualquier parte de la pantalla.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const active = focused || !!value;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.pill, active && styles.pillActive]}>
        {/* Icon */}
        <Ionicons
          name="search-outline"
          size={rw(20)}
          color={colors.grey100}
          style={styles.icon}
        />

        {/* Input */}
        <TextInput
          ref={inputRef}
          style={[styles.input, { fontSize: Math.max(fs(14), 16) }, { outlineStyle: 'none' } as any]}
          placeholder={placeholder}
          placeholderTextColor={colors.grey200}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />

        {/* Clear */}
        {!!value && (
          <TouchableOpacity
            onPress={() => onChange('')}
            activeOpacity={0.7}
            style={styles.clearBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={rw(13)} color={colors.grey200} />
          </TouchableOpacity>
        )}

        {/* Atajo de teclado (solo web, cuando el campo está vacío y sin foco) */}
        {Platform.OS === 'web' && !value && !focused && (
          <View style={styles.shortcutBadge} pointerEvents="none">
            <CustomText size="xs" weight="semibold" color="grey100">⌘</CustomText>
            <CustomText size="xs" weight="semibold" color="grey100">K</CustomText>
          </View>
        )}
      </View>

      {/* Hint */}
      {!!hint && !value && (
        <CustomText size="xs" color="grey200" style={styles.hint}>{hint}</CustomText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: rw(16),
    paddingTop: rh(14),
    paddingBottom: rh(6),
    gap: rh(6),
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(12),
    backgroundColor: colors.white,
    paddingHorizontal: rw(18),
    height: rh(58),
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.grey50,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  pillActive: {
    borderColor: colors.grey150,
    shadowOpacity: 0.08,
  },
  icon: { flexShrink: 0 },
  input: {
    flex: 1,
    color: colors.black100,
    fontFamily: 'Montserrat_400Regular',
  },
  clearBtn: {
    width: rw(28),
    height: rw(28),
    borderRadius: rw(14),
    backgroundColor: colors.grey200 + '14',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shortcutBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(2),
    paddingHorizontal: rw(8),
    paddingVertical: rh(4),
    borderRadius: borderRadius.sm,
    backgroundColor: colors.grey50,
  },
  hint: {
    paddingHorizontal: rw(10),
  },
});
