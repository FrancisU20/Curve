import React from 'react';
import { Text, TextStyle, StyleSheet, PixelRatio } from 'react-native';
import { colors, fontWeight } from '@/theme';
import { useResponsive } from '@/theme';
import { useTheme } from '@/theme/ThemeContext';

type Weight = keyof typeof fontWeight;
type ColorKey = keyof typeof colors;

// Base font sizes (design at 390px width)
const BASE_SIZES = {
  xs:    10, sm:    12, base:  14,
  md:    16, lg:    18, xl:    20,
  '2xl': 24, '3xl': 28, '4xl': 32,
} as const;
type Size = keyof typeof BASE_SIZES;

const FONT_FAMILY: Record<string, string> = {
  '400': 'Montserrat_400Regular',
  '500': 'Montserrat_500Medium',
  '600': 'Montserrat_600SemiBold',
  '700': 'Montserrat_700Bold',
};

interface Props {
  children: React.ReactNode;
  size?: Size;
  weight?: Weight;
  color?: ColorKey;
  style?: TextStyle;
  numberOfLines?: number;
  align?: TextStyle['textAlign'];
}

export function CustomText({
  children,
  size = 'base',
  weight = 'normal',
  color = 'black100',
  style,
  numberOfLines,
  align,
}: Props) {
  const { fs } = useResponsive(); // live window-based font scaling
  const theme = useTheme(); // brand200/300/400 + beige100/200 dinámicos (no-op fuera del módulo cliente)
  const fw = fontWeight[weight];
  const fontFamily = FONT_FAMILY[fw] ?? 'Montserrat_400Regular';
  const resolvedColor = (theme as Partial<typeof colors>)[color] ?? colors[color];

  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        styles.base,
        {
          fontFamily,
          fontSize: fs(BASE_SIZES[size]), // responsive + Montserrat + ×0.90
          color: resolvedColor,
          textAlign: align,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
    flexShrink: 1,
  },
});
