import { createContext, useContext, useMemo } from 'react';
import { usePathname } from 'expo-router';
import { colors } from './colors';
import { hexToHsl, hslToHex, contrastOn } from './colorMath';
import { useBranchStore } from '@/stores/branch.store';

export interface DynamicTheme {
  brand200: string;
  brand300: string;
  brand400: string;
  beige100: string;
  beige200: string;
  onBrand: string;
}

const DEFAULT_THEME: DynamicTheme = {
  brand200: colors.brand200,
  brand300: colors.brand300,
  brand400: colors.brand400,
  beige100: colors.beige100,
  beige200: colors.beige200,
  onBrand: contrastOn(colors.brand200),
};

// El color que elige el admin (de sucursal o de tipo de ejercicio) es
// materia prima, no el valor final: se normaliza en HSL para que siempre
// lea bien como acento de marca, sin importar si el admin escogió algo
// pálido u oscuro.
export function deriveBrandPalette(sourceHex: string): DynamicTheme {
  const hsl = hexToHsl(sourceHex);
  if (!hsl) return DEFAULT_THEME;
  const { h } = hsl;
  const s = clamp(Math.max(hsl.s, 0.45), 0.45, 0.85);
  const l = clamp(hsl.l, 0.38, 0.58);

  const brand200 = hslToHex(h, s, l);
  const brand300 = hslToHex(h, s, clamp(l - 0.12, 0.12, 1));
  const brand400 = hslToHex(h, s, clamp(l - 0.24, 0.08, 1));
  const beigeS = clamp(hsl.s, 0.1, 0.2);
  const beige100 = hslToHex(h, beigeS, 0.9);
  const beige200 = hslToHex(h, clamp(beigeS + 0.04, 0.1, 0.26), 0.83);

  return { brand200, brand300, brand400, beige100, beige200, onBrand: contrastOn(brand200) };
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

const ThemeContext = createContext<DynamicTheme>(DEFAULT_THEME);

// Las pantallas de agendar/mis-reservas usan el color del TIPO de
// ejercicio como fuente; el resto del módulo cliente usa el color de la
// SUCURSAL. Fuera del módulo cliente (admin, auth, login, verify) el
// store de sucursal nunca se puebla, así que siempre cae al default.
function usesExerciseTypeColor(pathname: string): boolean {
  return pathname.startsWith('/class') || pathname.startsWith('/user-class');
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const branchColor = useBranchStore((s) => s.selectedBranchColor);
  const typeColor = useBranchStore((s) => s.selectedExerciseTypeColor);

  const source = usesExerciseTypeColor(pathname) ? (typeColor ?? branchColor) : branchColor;

  const theme = useMemo(
    () => (source ? deriveBrandPalette(source) : DEFAULT_THEME),
    [source],
  );

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): DynamicTheme {
  return useContext(ThemeContext);
}
