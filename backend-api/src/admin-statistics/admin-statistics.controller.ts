import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { DatabaseAuthorizedRequest } from 'src/auth/authenticated-request';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { AdminStatisticsService } from './admin-statistics.service';
import { AttendanceService } from './attendance.service';
import {
  MarkAttendanceDto,
  StatisticsExportQueryDto,
  StatisticsQueryDto,
} from './dto/statistics-query.dto';

@Controller('admin/statistics')
@Roles('admin')
@UseGuards(RolesGuard)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
export class AdminStatisticsController {
  constructor(
    private readonly statistics: AdminStatisticsService,
    private readonly attendance: AttendanceService,
  ) {}

  @Get('overview')
  overview(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.overview(query, request.tenantId!);
  }

  @Get('sales/summary')
  salesSummary(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.salesSummary(query, request.tenantId!);
  }

  @Get('sales/timeseries')
  salesTimeseries(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.salesTimeseries(query, request.tenantId!);
  }

  @Get('sales/by-plan')
  salesByPlan(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.salesByPlan(query, request.tenantId!);
  }

  @Get('memberships/summary')
  membershipsSummary(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.membershipsSummary(query, request.tenantId!);
  }

  @Get('memberships/utilization')
  membershipsUtilization(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.membershipsUtilization(query, request.tenantId!);
  }

  @Get('memberships/renewals')
  membershipsRenewals(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.membershipsRenewals(query, request.tenantId!);
  }

  @Get('classes/summary')
  classesSummary(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.classesSummary(query, request.tenantId!);
  }

  @Get('classes/timeseries')
  classesTimeseries(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.classesTimeseries(query, request.tenantId!);
  }

  @Get('classes/ranking')
  classesRanking(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.classesRanking(query, request.tenantId!);
  }

  @Get('classes/occupancy')
  classesOccupancy(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.classesOccupancy(query, request.tenantId!);
  }

  @Patch('classes/attendance/:reservationId')
  markAttendance(
    @Param('reservationId', new ParseUUIDPipe({ version: '4' }))
    reservationId: string,
    @Body() body: MarkAttendanceDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.attendance.markAttendance(
      reservationId,
      body.status,
      request.user.databaseId,
      request.tenantId!,
    );
  }

  @Get('clients/summary')
  clientsSummary(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.clientsSummary(query, request.tenantId!);
  }

  @Get('clients/ranking')
  clientsRanking(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.clientsRanking(query, request.tenantId!);
  }

  @Get('clients/retention')
  clientsRetention(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.clientsRetention(query, request.tenantId!);
  }

  @Get('clients/cohorts')
  clientsCohorts(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.clientsCohorts(query, request.tenantId!);
  }

  @Get('clients/segments')
  clientsSegments(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.clientsSegments(query, request.tenantId!);
  }

  @Get('operations/alerts')
  operationsAlerts(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.operationsAlerts(query, request.tenantId!);
  }

  @Get('data-quality')
  dataQuality(
    @Query() query: StatisticsQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.dataQuality(query, request.tenantId!);
  }

  @Get('options')
  options(@Req() request: DatabaseAuthorizedRequest) {
    return this.statistics.options(request.tenantId!);
  }

  @Get('export')
  export(
    @Query() query: StatisticsExportQueryDto,
    @Req() request: DatabaseAuthorizedRequest,
  ) {
    return this.statistics.export(query, request.tenantId!);
  }
}
