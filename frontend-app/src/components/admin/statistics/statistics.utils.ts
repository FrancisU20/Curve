import type { SalesSeriesPoint } from "@/types";

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addIsoDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return formatIsoDate(date);
}

export function ecuadorToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Guayaquil",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function weekBounds(value: string): { from: string; to: string } {
  const date = new Date(`${value}T00:00:00.000Z`);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  const from = addIsoDays(value, -daysSinceMonday);
  return { from, to: addIsoDays(from, 6) };
}

export function monthBounds(value: string): { from: string; to: string } {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const to = formatIsoDate(new Date(Date.UTC(year, month, 0)));
  return { from, to };
}

export function yearBounds(value: string): { from: string; to: string } {
  const year = value.slice(0, 4);
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export function isoToPickerDate(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

export function csvCell(value: unknown): string {
  const text =
    value === null || value === undefined
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function money(value: number): string {
  return `$${Number(value ?? 0).toLocaleString("es-EC", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Sin decimales — para labels de charts/ejes donde $1.450,00 sobra. */
export function moneyShort(value: number): string {
  return `$${Math.round(Number(value ?? 0)).toLocaleString("es-EC")}`;
}

/** Redondea hacia arriba a un tope "lindo" (1/2/5 × 10^n) para ejes de chart. */
export function niceAxisMax(value: number): number {
  if (value <= 0) return 100;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const residual = value / magnitude;
  const niceResidual = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10;
  return niceResidual * magnitude;
}

export function shortDate(value: string): string {
  if (!value) return "—";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(
    "es-EC",
    { day: "2-digit", month: "short" },
  );
}

const ZERO_KEYS: Array<keyof SalesSeriesPoint> = [
  "sales", "revenue", "totalSales", "totalRevenue",
  "estimatedSales", "confirmedSales", "pendingSales",
  "estimatedRevenue", "confirmedRevenue", "pendingRevenue",
];
const CUMULATIVE_KEYS: Array<keyof SalesSeriesPoint> = [
  "cumulativeTotalSales", "cumulativeConfirmedSales", "cumulativePendingSales",
  "cumulativeTotalRevenue", "cumulativeConfirmedRevenue", "cumulativePendingRevenue",
];

/**
 * El backend solo manda un punto por día CON actividad — un mes con ventas
 * solo los primeros 10 días se veía con 10 barras en vez de las 30/31 del
 * mes. Rellena los días sin actividad con 0 (acumulados arrastran el
 * último valor conocido) desde `from` hasta `to` completo.
 *
 * No se limita a "hoy": el reloj real de este entorno de pruebas puede no
 * coincidir con las fechas 2026 de los datos de demo, así que capar ahí
 * dejaba el relleno sin efecto para cualquier periodo "futuro" según el
 * reloj real. `from`/`to` ya vienen acotados por el período consultado.
 */
export function densifySalesSeries(
  series: SalesSeriesPoint[],
  from: string,
  to: string,
): SalesSeriesPoint[] {
  if (from > to) return series;

  const byDate = new Map(series.map((p) => [p.period.slice(0, 10), p]));
  const result: SalesSeriesPoint[] = [];
  let lastCumulative: Partial<SalesSeriesPoint> = {};

  for (let d = from; d <= to; d = addIsoDays(d, 1)) {
    const existing = byDate.get(d);
    if (existing) {
      result.push(existing);
      lastCumulative = existing;
      continue;
    }
    const filled: Record<string, unknown> = { period: d };
    for (const key of ZERO_KEYS) filled[key] = 0;
    for (const key of CUMULATIVE_KEYS) filled[key] = lastCumulative[key] ?? 0;
    result.push(filled as unknown as SalesSeriesPoint);
  }
  return result;
}
