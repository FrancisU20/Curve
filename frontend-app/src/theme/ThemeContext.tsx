import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors } from './colors';
import { hexToHsl, hslToHex, contrastOn } from './colorMath';
import { useBranchStore } from '@/stores/branch.store';
import { useAuthStore } from '@/stores/auth.store';
import { branchService } from '@/services/branch.service';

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

// Pantallas "comunes" (login, onboarding, registro, recuperar contraseña,
// unauthorized, not-found) no deben verse teñidas del color de marca —
// son utilitarias/pre-sesión, no parte de la experiencia de cliente por
// sucursal. Usan una paleta neutra fija en vez del brand/beige estático.
const NEUTRAL_THEME: DynamicTheme = {
  brand200: colors.grey200,
  brand300: colors.black200,
  brand400: colors.black,
  beige100: colors.grey50,
  beige200: colors.grey150,
  onBrand: colors.white,
};

// El color que elige el admin (de sucursal o de tipo de ejercicio) es
// materia prima, no el valor final: se normaliza en HSL para que siempre
// lea bien como acento de marca, sin importar si el admin escogió algo
// pálido u oscuro.
export function deriveBrandPalette(sourceHex: string): DynamicTheme {
  const hsl = hexToHsl(sourceHex);
  if (!hsl) return DEFAULT_THEME;
  const { h } = hsl;
  // Un piso de 45% de saturación se sentía bien para un azul vívido, pero
  // el café real de Curve (#A0917D) apenas tiene ~14% — forzarlo hasta 45%
  // lo volvía dorado/amarillo en vez de café. El piso solo debe rescatar
  // colores realmente grises (bajo ~12%), no "acentuar" un tono ya
  // intencionalmente apagado como el marrón de marca.
  const s = clamp(hsl.s, 0.12, 0.85);
  // brand200 (acento principal: botones, selección activa) no es una copia
  // 1:1 del color fuente — un poco más claro, conservando el mismo matiz,
  // igual que el café real de Curve (#A0917D) es más claro que un marrón
  // oscuro sin dejar de leerse como marrón.
  const baseL = clamp(hsl.l, 0.38, 0.58);
  const l = clamp(baseL + 0.07, 0.45, 0.65);

  const brand200 = hslToHex(h, s, l);
  const brand300 = hslToHex(h, s, clamp(l - 0.12, 0.12, 1));
  const brand400 = hslToHex(h, s, clamp(l - 0.24, 0.08, 1));
  // Antes esto se topaba en 20% de saturación sin importar el matiz —
  // con colores de marca vivos (ej. azules) daba un beige gris lavado en
  // vez de un pastel reconocible. Escala la saturación fuente en vez de
  // capearla tan bajo, así el "hueso" se ve como un tinte real del color,
  // no un gris con tendencia de color.
  const beigeS = clamp(hsl.s * 0.6 + 0.18, 0.24, 0.42);
  const beige100 = hslToHex(h, beigeS, 0.88);
  const beige200 = hslToHex(h, clamp(beigeS + 0.08, 0.24, 0.5), 0.78);

  return { brand200, brand300, brand400, beige100, beige200, onBrand: contrastOn(brand200) };
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

const ThemeContext = createContext<DynamicTheme>(DEFAULT_THEME);

const HeaderThemeContext = createContext<DynamicTheme | null>(null);

type ReservationBranch = { id: string; color: string | null; typeColor: string | null };
const ReservationFilterContext = createContext<{
  branch: ReservationBranch | null;
  selectBranch: (branch: ReservationBranch | null) => void;
}>({ branch: null, selectBranch: () => {} });

export const useReservationFilter = () => useContext(ReservationFilterContext);

/** El filtro de reservas se comparte con su chrome, sin modificar dónde se agenda. */
export function ClientThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const parentTheme = useTheme();
  const [branch, selectBranch] = useState<ReservationBranch | null>(null);
  const isReservations = pathname.startsWith('/user-class');
  const contentTheme = useMemo(() => !isReservations ? parentTheme : branch
    ? deriveBrandPalette(branch.typeColor ?? branch.color ?? colors.brand200)
    : NEUTRAL_THEME, [isReservations, branch, parentTheme]);
  const headerTheme = useMemo(() => !isReservations ? null : branch
    ? deriveBrandPalette(branch.color ?? colors.brand200)
    : NEUTRAL_THEME, [isReservations, branch]);

  return (
    <ReservationFilterContext.Provider value={{ branch, selectBranch }}>
      <HeaderThemeContext.Provider value={headerTheme}>
        <ThemeContext.Provider value={contentTheme}>{children}</ThemeContext.Provider>
      </HeaderThemeContext.Provider>
    </ReservationFilterContext.Provider>
  );
}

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
  const initFromUser = useBranchStore((s) => s.initFromUser);

  // Inicializa la sucursal/tipo activos apenas hay sesión — antes esto solo
  // pasaba si la pantalla actual montaba <BranchTypeSwitcher> (dashboard,
  // agendar), así que entrar directo a otra pantalla (deep link, refresh)
  // se quedaba en el tema default aunque la clienta ya tuviera sucursal
  // guardada. Vive acá porque el theming depende de que esto corra siempre,
  // no de qué pantalla esté montada.
  const { user } = useAuthStore();
  const { data: branches = [] } = useQuery({
    queryKey: ['branchSummary'],
    queryFn: branchService.getClientSummary,
    enabled: !!user,
  });
  useEffect(() => {
    if (user && branches.length) initFromUser(user.id, user.activeBranchId, branches);
  }, [user, branches, initFromUser]);

  const source = usesExerciseTypeColor(pathname) ? (typeColor ?? branchColor) : branchColor;

  // Fuera del módulo cliente (admin, login, onboarding, registro, recuperar
  // contraseña, unauthorized, not-found, index) el store de sucursal nunca
  // se puebla, así que `source` siempre es null acá — y admin es panel
  // neutro ("admin puro"), no debe verse teñido del color de marca.
  const theme = useMemo(() => {
    if (source) return deriveBrandPalette(source);
    return NEUTRAL_THEME;
  }, [source]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): DynamicTheme {
  return useContext(ThemeContext);
}

// El header (ScreenHeader/CustomAppBar) es el mismo elemento de chrome en
// toda la app y debe verse consistente sin importar la pantalla — siempre
// color de SUCURSAL, nunca de tipo. Distinto de useTheme(), que en
// agendar/mis-reservas sí sigue el tipo de ejercicio para el contenido
// (botones, chips, tarjetas).
export function useHeaderTheme(): DynamicTheme {
  const branchColor = useBranchStore((s) => s.selectedBranchColor);
  const scopedTheme = useContext(HeaderThemeContext);
  const fallback = useMemo(
    () => (branchColor ? deriveBrandPalette(branchColor) : DEFAULT_THEME),
    [branchColor],
  );
  return scopedTheme ?? fallback;
}
