import { borderRadius, colors, rs, rw, spacing } from '@/theme';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CustomText } from './CustomText';
import { create } from 'zustand';

export type SnackBarType = 'success' | 'error' | 'info';

interface SnackBarState {
  visible: boolean;
  message: string;
  type: SnackBarType;
  show: (message: string, type?: SnackBarType) => void;
  hide: () => void;
}

export const useSnackBar = create<SnackBarState>((set) => ({
  visible: false,
  message: '',
  type: 'info',
  show: (message, type = 'info') => set({ visible: true, message, type }),
  hide: () => set({ visible: false }),
}));

const TYPE_CONFIG = {
  success: { bg: colors.green200,  icon: 'checkmark-circle' as const },
  error:   { bg: colors.red300,    icon: 'close-circle'      as const },
  info:    { bg: colors.blue200,   icon: 'information-circle' as const },
};

export function SnackBarProvider() {
  const { visible, message, type, hide } = useSnackBar();
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(120)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (visible) {
      clearTimeout(timer.current);
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 80,
        friction: 10,
      }).start();
      timer.current = setTimeout(() => {
        dismiss();
      }, 3500);
    }
    return () => clearTimeout(timer.current);
  }, [visible, message]);

  const dismiss = () => {
    Animated.timing(translateY, {
      toValue: 120,
      duration: 250,
      useNativeDriver: true,
    }).start(() => hide());
  };

  if (!visible) return null;

  const config = TYPE_CONFIG[type];

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: config.bg,
          bottom: insets.bottom + rw(16),
          transform: [{ translateY }],
        },
      ]}
    >
      <Ionicons name={config.icon} size={rs(20)} color={colors.white} />
      <CustomText size="sm" color="white100" style={styles.message} numberOfLines={3}>
        {message}
      </CustomText>
      <TouchableOpacity onPress={dismiss} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Ionicons name="close" size={rs(18)} color={colors.white} />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: rw(16),
    right: rw(16),
    flexDirection: 'row',
    alignItems: 'center',
    gap: rw(10),
    paddingVertical: rw(12),
    paddingHorizontal: rw(16),
    borderRadius: borderRadius.lg,
    zIndex: 9999,
    elevation: 10,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    ...(Platform.OS === 'web' ? { maxWidth: 480, alignSelf: 'center' as any } : {}),
  },
  message: {
    flex: 1,
    lineHeight: rs(18),
  },
});
