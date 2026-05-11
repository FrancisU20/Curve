// Border radius is the only static token here.
// Spacing values live in responsive.ts (rs_spacing) to stay device-aware.
export const borderRadius = {
  sm:   4,
  md:   8,
  lg:   12,
  xl:   16,
  '2xl': 24,
  full: 9999,
} as const;
