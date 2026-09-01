import { IsBooleanString, IsEnum, IsOptional, Matches } from 'class-validator';

export enum StatisticsGranularity {
  DAY = 'day',
  WEEK = 'week',
  MONTH = 'month',
  YEAR = 'year',
}

export class StatisticsQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;

  @IsOptional()
  @IsEnum(StatisticsGranularity)
  granularity: StatisticsGranularity = StatisticsGranularity.MONTH;

  @IsOptional()
  @IsBooleanString()
  compare?: string;
}

export enum StatisticsExportDomain {
  SALES = 'sales',
  PLANS = 'plans',
  CLASSES = 'classes',
  CLIENTS = 'clients',
}

export class StatisticsExportQueryDto extends StatisticsQueryDto {
  @IsEnum(StatisticsExportDomain)
  domain: StatisticsExportDomain;
}

export enum AttendanceStatus {
  UNKNOWN = 'UNKNOWN',
  ATTENDED = 'ATTENDED',
  NO_SHOW = 'NO_SHOW',
}

export class MarkAttendanceDto {
  @IsEnum(AttendanceStatus)
  status: AttendanceStatus;
}
