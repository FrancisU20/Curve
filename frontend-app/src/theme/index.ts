/**
 * Single source of truth for the design system.
 *
 * Usage:
 *   import { colors, spacing, borderRadius, rw, rh, rs, useResponsive } from '@/theme'
 *   // or with relative path from src/: import { ... } from '@/theme'
 *
 * Responsive strategy:
 *   - StyleSheet.create → use rw / rh / rs  (static, calculated at startup from device dims)
 *   - Component inline styles → use useResponsive() hook (reacts to window resize on web)
 *   - Fonts → CustomText handles it internally via useResponsive()
 */

// Colors
export { colors } from './colors';
export type { ColorName } from './colors';

// Spacing & shape
export { borderRadius } from './spacing';

// Responsive utilities
export {
  rw,
  rh,
  rs,
  screen,
  useResponsive,
  rs_spacing as spacing,
  rs_fontSize as fontSize,
} from './responsive';

// Font weights (static — Montserrat loaded via expo-google-fonts in _layout.tsx)
export const fontWeight = {
  normal:   '400' as const,
  medium:   '500' as const,
  semibold: '600' as const,
  bold:     '700' as const,
};
