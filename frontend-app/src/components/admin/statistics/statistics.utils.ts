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

export function shortDate(value: string): string {
  if (!value) return "—";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(
    "es-EC",
    { day: "2-digit", month: "short" },
  );
}
