import { BadRequestException } from '@nestjs/common';
import { StatisticsGranularity } from '../dto/statistics-query.dto';
import { percentageChange, resolveStatisticsPeriod } from './statistics-period';

describe('resolveStatisticsPeriod', () => {
  const now = new Date('2026-08-31T18:00:00.000Z');

  it('resolves the Ecuador calendar month and previous equivalent period', () => {
    expect(
      resolveStatisticsPeriod(
        { granularity: StatisticsGranularity.MONTH },
        now,
      ),
    ).toMatchObject({
      from: '2026-08-01',
      to: '2026-08-31',
      previousFrom: '2026-07-01',
      previousTo: '2026-07-31',
      timezone: 'America/Guayaquil',
    });
  });

  it('uses Monday through Sunday for weekly periods', () => {
    expect(
      resolveStatisticsPeriod({ granularity: StatisticsGranularity.WEEK }, now),
    ).toMatchObject({ from: '2026-08-31', to: '2026-09-06' });
  });

  it('preserves a valid custom weekly range', () => {
    expect(
      resolveStatisticsPeriod(
        {
          granularity: StatisticsGranularity.WEEK,
          from: '2026-08-10',
          to: '2026-08-12',
        },
        now,
      ),
    ).toMatchObject({
      from: '2026-08-10',
      to: '2026-08-12',
      previousFrom: '2026-08-07',
      previousTo: '2026-08-09',
    });
  });

  it('accepts a selected day and rejects a multi-day daily range', () => {
    expect(
      resolveStatisticsPeriod(
        {
          granularity: StatisticsGranularity.DAY,
          from: '2026-08-10',
          to: '2026-08-10',
        },
        now,
      ),
    ).toMatchObject({ from: '2026-08-10', to: '2026-08-10' });

    expect(() =>
      resolveStatisticsPeriod(
        {
          granularity: StatisticsGranularity.DAY,
          from: '2026-08-10',
          to: '2026-08-12',
        },
        now,
      ),
    ).toThrow(BadRequestException);
  });

  it('requires complete calendar months and years', () => {
    expect(
      resolveStatisticsPeriod(
        {
          granularity: StatisticsGranularity.MONTH,
          from: '2026-02-01',
          to: '2026-02-28',
        },
        now,
      ),
    ).toMatchObject({
      from: '2026-02-01',
      to: '2026-02-28',
      previousFrom: '2026-01-01',
      previousTo: '2026-01-31',
    });

    expect(
      resolveStatisticsPeriod(
        {
          granularity: StatisticsGranularity.YEAR,
          from: '2024-01-01',
          to: '2024-12-31',
        },
        now,
      ),
    ).toMatchObject({
      previousFrom: '2023-01-01',
      previousTo: '2023-12-31',
    });

    expect(() =>
      resolveStatisticsPeriod(
        {
          granularity: StatisticsGranularity.YEAR,
          from: '2026-01-02',
          to: '2026-12-31',
        },
        now,
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects reversed ranges', () => {
    expect(() =>
      resolveStatisticsPeriod(
        {
          granularity: StatisticsGranularity.DAY,
          from: '2026-08-12',
          to: '2026-08-10',
        },
        now,
      ),
    ).toThrow(BadRequestException);
  });
});

describe('percentageChange', () => {
  it('returns a percentage and handles a zero baseline', () => {
    expect(percentageChange(120, 100)).toBe(20);
    expect(percentageChange(0, 0)).toBe(0);
    expect(percentageChange(10, 0)).toBeNull();
  });
});
