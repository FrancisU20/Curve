import { DataSource } from 'typeorm';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { StatisticsQueryDto } from '../dto/statistics-query.dto';
import {
  resolveStatisticsPeriod,
  StatisticsPeriod,
} from '../utils/statistics-period';

export type StatisticsRow = Record<string, unknown>;

export abstract class StatisticsServiceBase {
  protected constructor(protected readonly dataSource: DataSource) {}

  protected response<T>(message: string, data: T): StandardResponse<T> {
    return new StandardResponse(true, message, data, 200);
  }

  protected number(value: unknown): number {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  protected period(query: StatisticsQueryDto): StatisticsPeriod {
    return resolveStatisticsPeriod(query);
  }
}
