import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

export const ECUADOR_TIME_ZONE = 'America/Guayaquil';
export const BOOKING_NOTICE_MS = 2 * 60 * 60 * 1000;

export function ecuadorDate(now = new Date()): string {
  return formatInTimeZone(now, ECUADOR_TIME_ZONE, 'yyyy-MM-dd');
}

export function shiftDate(date: string, days: number): string {
  const shifted = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

export function bookingAllowed(
  date: string | Date,
  time: string,
  now = new Date(),
  timeZone = ECUADOR_TIME_ZONE,
): boolean {
  const day =
    typeof date === 'string'
      ? date.slice(0, 10)
      : date.toISOString().slice(0, 10);
  const start = fromZonedTime(`${day}T${time.slice(0, 5)}:00`, timeZone);
  return start.getTime() - now.getTime() > BOOKING_NOTICE_MS;
}
