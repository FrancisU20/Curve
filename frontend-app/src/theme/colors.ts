/**
 * Curve Pilates — Color System
 * Cambia aquí para propagar por toda la app.
 */

export const colors = {
  // Whites
  white100: '#F7F7F1',
  white200: '#EDEAD0',

  // Beiges (primary accent)
  beige100: '#E0D4C3',
  beige200: '#CAB49F',

  // Browns
  brown200: '#A0917D',
  brown300: '#8A8074',
  brown400: '#56514B',

  // Blacks
  black100: '#313031',
  black200: '#262626',

  // Greys
  grey100: '#6B6B6B',
  grey200: '#414041',

  // Accents
  green200: '#687664',
  orange300: '#F3AF45',
  red300: '#AA5558',
  gold100: '#BDAA70',
  blue200: '#475DA5',
  purple200: '#7167C1',

  // Utility
  transparent: 'transparent',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export type ColorName = keyof typeof colors;
