// Utilidades de color puras, sin dependencias — usadas para derivar la
// paleta dinámica (brand + beige) a partir del color que el admin elige
// para una sucursal o un tipo de ejercicio (ver ThemeContext.tsx).

export interface Hsl { h: number; s: number; l: number }

const HEX_RE = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

// Devuelve null en vez de reventar: el color de sucursal/tipo es dato de
// negocio arbitrario (lo eligió un admin en un color picker), no se puede
// asumir que siempre es un hex válido de 6 dígitos.
export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const match = HEX_RE.exec(hex.trim());
  if (!match) return null;
  let h = match[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const num = parseInt(h, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function toHex2(n: number): string {
  return Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function hexToHsl(hex: string): Hsl | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  switch (max) {
    case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
    case g: h = ((b - r) / d + 2) / 6; break;
    default: h = ((r - g) / d + 4) / 6;
  }
  return { h: h * 360, s, l };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360 / 360;
  s = clamp(s, 0, 1);
  l = clamp(l, 0, 1);
  if (s === 0) {
    const v = l * 255;
    return rgbToHex(v, v, v);
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return rgbToHex(
    hue2rgb(hh + 1 / 3) * 255,
    hue2rgb(hh) * 255,
    hue2rgb(hh - 1 / 3) * 255,
  );
}

// Luminancia relativa (WCAG 2.x) — para decidir qué texto (blanco o
// negro) lee mejor sobre un color de fondo arbitrario.
export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 1; // si no se puede parsear, asume claro → texto oscuro
  const chan = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * chan(rgb.r) + 0.7152 * chan(rgb.g) + 0.0722 * chan(rgb.b);
}

export function contrastOn(hex: string, dark = '#262626', light = '#FFFFFF'): string {
  return relativeLuminance(hex) > 0.42 ? dark : light;
}

// Reemplaza el hack `colors.brand200 + '20'` — ese concat silenciosamente
// produce basura si el hex viene con alpha propio o mal formado; esto
// valida primero y cae a un valor neutro si el input no es un hex limpio.
export function withAlpha(hex: string, alphaHex: string, fallback = '#00000000'): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return fallback;
  return `${rgbToHex(rgb.r, rgb.g, rgb.b)}${alphaHex}`;
}
