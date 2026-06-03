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

  // Social
  whatsapp: '#25D366',
  instagram: '#E1306C',

  // Overlays
  black100Alpha18: 'rgba(49,48,49,0.18)',
  black100Alpha35: 'rgba(49,48,49,0.35)',
  blackAlpha20: 'rgba(0,0,0,0.2)',
  blackAlpha45: 'rgba(0,0,0,0.45)',
  blackAlpha92: 'rgba(0,0,0,0.92)',
  whiteAlpha25: 'rgba(255,255,255,0.25)',
  whiteAlpha40: 'rgba(255,255,255,0.4)',
  whiteAlpha70: 'rgba(255,255,255,0.7)',
  white100Alpha88: 'rgba(247,247,241,0.88)',

  // Utility
  transparent: 'transparent',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export type ColorName = keyof typeof colors;
