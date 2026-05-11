import { Dimensions, PixelRatio, Platform } from 'react-native';
import { useWindowDimensions } from 'react-native';

const BASE_W = 390; // iPhone 14 base design width

const { width: INIT_W, height: INIT_H } = Dimensions.get('window');

// Static helpers for StyleSheet.create (calculated once at startup)
// Capped at 1.3× so tablets/web don't explode
const wScale = Math.min(INIT_W / BASE_W, 1.3);
const hScale = Math.min(INIT_H / 844, 1.3);

/** Width-relative scale for padding, icon sizes, etc. */
export function rw(size: number): number {
  return Math.round(size * wScale);
}

/** Height-relative scale for vertical spacing. */
export function rh(size: number): number {
  return Math.round(size * hScale);
}

/** Moderate font scale (static, use in StyleSheet). */
export function rs(size: number): number {
  const scale = Math.min(INIT_W / BASE_W, 1.2); // tighter cap for fonts
  return Math.round(PixelRatio.roundToNearestPixel(size * scale));
}

/** Hook — returns live-updating responsive helpers for components
 *  that need to react to window resize (web, orientation changes). */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const scale  = Math.min(width / BASE_W, 1.3);
  const fScale = Math.min(width / BASE_W, 1.15) * 0.90; // font: tighter cap with 0.90 correction

  return {
    width,
    height,
    /** Percentage of current width:  wp(5) = 5% of width */
    wp: (pct: number) => width  * pct / 100,
    /** Percentage of current height: hp(50) = 50% of height */
    hp: (pct: number) => height * pct / 100,
    /** Responsive size relative to width */
    rw: (size: number) => Math.round(size * scale),
    /** Font size — scales with width, capped, ×0.90 */
    fs: (base: number) => Math.round(PixelRatio.roundToNearestPixel(base * fScale)),
    isTablet: width >= 768,
    isWeb:    Platform.OS === 'web',
  };
}

export const screen = {
  width:  INIT_W,
  height: INIT_H,
  isTablet: INIT_W >= 768,
  isWeb: Platform.OS === 'web',
};

export const rs_spacing = {
  xs:    rw(4),
  sm:    rw(8),
  md:    rw(16),
  lg:    rw(24),
  xl:    rw(32),
  '2xl': rw(48),
  '3xl': rw(64),
} as const;

export const rs_fontSize = {
  xs:    rs(10),
  sm:    rs(12),
  base:  rs(14),
  md:    rs(16),
  lg:    rs(18),
  xl:    rs(20),
  '2xl': rs(24),
  '3xl': rs(28),
  '4xl': rs(32),
} as const;
