/** Las fechas/horas de clases de Curve pertenecen a Ecuador continental. */
export const ECUADOR_TIME_ZONE = 'America/Guayaquil';
export const BOOKING_NOTICE_MS = 2 * 60 * 60 * 1000;

export function ecuadorDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ECUADOR_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (name: string) => parts.find((p) => p.type === name)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function classInstant(date: string, time = '00:00:00'): Date {
  // Ecuador continental es UTC-5, sin cambios estacionales.
  return new Date(`${date.split('T')[0]}T${time.slice(0, 5)}:00-05:00`);
}

export function formatClassDate(date: string, options: Intl.DateTimeFormatOptions): string {
  return classInstant(date).toLocaleDateString('es-EC', { ...options, timeZone: ECUADOR_TIME_ZONE });
}

export function bookingAllowed(date: string, time: string, now: Date): boolean {
  return classInstant(date, time).getTime() - now.getTime() > BOOKING_NOTICE_MS;
}

export function weekDates(today: string): string[] {
  const date = new Date(`${today}T12:00:00Z`);
  const day = date.getUTCDay();
  date.setUTCDate(date.getUTCDate() + (day === 0 ? 1 : 1 - day));
  return Array.from({ length: 6 }, (_, i) => {
    const next = new Date(date);
    next.setUTCDate(next.getUTCDate() + i);
    return next.toISOString().slice(0, 10);
  });
}
