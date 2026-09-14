/**
 * Curve Pilates — Color System
 * Cambia aquí para propagar por toda la app.
 */

export const colors = {
  // Whites
  white100: '#F7F7F1',
  white200: '#EDEAD0',

  // Beiges — fondos/tarjetas suaves. Valor estático por defecto; en el
  // módulo cliente se sobreescribe dinámicamente vía useTheme() (ver
  // theme/ThemeContext.tsx) con un tinte derivado del color de marca.
  // El admin NO usa estos tokens (ver grey50/grey150) — panel neutro,
  // desligado de la marca.
  beige100: '#E0D4C3',
  beige200: '#CAB49F',

  // Brand — acento/marca. Usado en el módulo cliente y pantallas públicas;
  // en el módulo cliente se sobreescribe además dinámicamente vía
  // useTheme() con la paleta derivada del color de la sucursal o del tipo
  // de ejercicio activo. El admin NO usa estos tokens (ver grey200/black200)
  // — panel neutro, desligado de la marca. Única excepción: los swatches
  // que muestran el color real de una sucursal/tipo de ejercicio en
  // admin/catalog y admin/user-class (esos vienen del dato, no de este token).
  brand200: '#A0917D',
  brand300: '#8A8074',
  brand400: '#56514B',

  // Blacks — también el acento oscuro del admin (headers, fondos), neutro
  // y desligado de la marca.
  black100: '#313031',
  black200: '#262626',

  // Greys — también el acento neutro del admin ("admin puro"): grey200
  // hace de acento primario (botones, tabs activos, links), grey100 de
  // secundario/ícono, grey50/grey150 de fondos y bordes suaves —
  // equivalentes neutros de beige100/beige200.
  grey50: '#E7E6E3', // gris claro neutro — tarjetas que NO deben teñirse con el color de marca
  grey100: '#6B6B6B',
  grey150: '#BDBDBA', // gris medio-claro — bordes/chips neutros (equivalente neutro de beige200)
  grey200: '#414041',

  // Accents — "Sage Green", elegido por el cliente para acoplar con la marca
  green200: '#7C9473',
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
  whiteAlpha10: 'rgba(255,255,255,0.1)',
  whiteAlpha18: 'rgba(255,255,255,0.18)',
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
