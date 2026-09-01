import { BadRequestException } from '@nestjs/common';
import { formatInTimeZone } from 'date-fns-tz';
import {
  StatisticsGranularity,
  StatisticsQueryDto,
} from '../dto/statistics-query.dto';

export const STATISTICS_TIMEZONE = 'America/Guayaquil';

export interface StatisticsPeriod {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  granularity: StatisticsGranularity;
  timezone: string;
  compare: boolean;
}

function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new BadRequestException(`Fecha inválida: ${value}`);
  }
  return parsed;
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function defaultBounds(
  granularity: StatisticsGranularity,
  todayValue: string,
): { from: string; to: string } {
  const today = parseDate(todayValue);
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();

  if (granularity === StatisticsGranularity.DAY) {
    return { from: todayValue, to: todayValue };
  }
  if (granularity === StatisticsGranularity.WEEK) {
    const daysSinceMonday = (today.getUTCDay() + 6) % 7;
    const monday = addDays(today, -daysSinceMonday);
    return { from: formatDate(monday), to: formatDate(addDays(monday, 6)) };
  }
  if (granularity === StatisticsGranularity.YEAR) {
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }

  return {
    from: `${year}-${String(month + 1).padStart(2, '0')}-01`,
    to: formatDate(new Date(Date.UTC(year, month + 1, 0))),
  };
}

export function resolveStatisticsPeriod(
  query: StatisticsQueryDto,
  now: Date = new Date(),
): StatisticsPeriod {
  const granularity = query.granularity ?? StatisticsGranularity.MONTH;
  const today = formatInTimeZone(now, STATISTICS_TIMEZONE, 'yyyy-MM-dd');
  const defaults = defaultBounds(granularity, today);
  const from = query.from ?? defaults.from;
  const to = query.to ?? defaults.to;
  const fromDate = parseDate(from);
  const toDate = parseDate(to);

  if (fromDate > toDate) {
    throw new BadRequestException(
      'La fecha inicial no puede superar la final.',
    );
  }

  const days =
    Math.round((toDate.getTime() - fromDate.getTime()) / 86400000) + 1;
  if (days > 3660) {
    throw new BadRequestException(
      'El rango estadístico no puede superar 10 años.',
    );
  }

  const previousToDate = addDays(fromDate, -1);
  const previousFromDate = addDays(previousToDate, -(days - 1));

  return {
    from,
    to,
    previousFrom: formatDate(previousFromDate),
    previousTo: formatDate(previousToDate),
    granularity,
    timezone: STATISTICS_TIMEZONE,
    compare: query.compare !== 'false',
  };
}

export function percentageChange(
  current: number,
  previous: number,
): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Number((((current - previous) / previous) * 100).toFixed(2));
}
