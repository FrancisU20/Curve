import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, StyleSheet, Platform } from 'react-native';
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

  const active = focused || !!value;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.pill, active && styles.pillActive]}>
        {/* Icon */}
        <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
          <Ionicons
            name={value ? 'search' : 'search-outline'}
            size={rw(16)}
            color={active ? colors.white100 : colors.grey100}
          />
        </View>

        {/* Input */}
        <TextInput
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
            <Ionicons name="close" size={rw(13)} color={colors.brown200} />
          </TouchableOpacity>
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
    gap: rw(10),
    backgroundColor: colors.white100,
    paddingLeft: rw(6),
    paddingRight: rw(12),
    height: rh(52),
    borderRadius: borderRadius.full,
    borderWidth: 1.5,
    borderColor: colors.beige100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  pillActive: {
    borderColor: colors.brown200,
    shadowColor: colors.brown200,
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  iconWrap: {
    width: rw(36),
    height: rw(36),
    borderRadius: rw(18),
    backgroundColor: colors.beige100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconWrapActive: {
    backgroundColor: colors.brown200,
  },
  input: {
    flex: 1,
    color: colors.black100,
    fontFamily: Platform.OS === 'ios' ? 'System' : undefined,
  },
  clearBtn: {
    width: rw(28),
    height: rw(28),
    borderRadius: rw(14),
    backgroundColor: colors.brown200 + '14',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hint: {
    paddingHorizontal: rw(10),
  },
});
