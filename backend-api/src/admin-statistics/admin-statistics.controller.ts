import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { AdminStatisticsService } from './admin-statistics.service';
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
  constructor(private readonly statistics: AdminStatisticsService) {}

  @Get('overview')
  overview(@Query() query: StatisticsQueryDto) {
    return this.statistics.overview(query);
  }

  @Get('sales/summary')
  salesSummary(@Query() query: StatisticsQueryDto) {
    return this.statistics.salesSummary(query);
  }

  @Get('sales/timeseries')
  salesTimeseries(@Query() query: StatisticsQueryDto) {
    return this.statistics.salesTimeseries(query);
  }

  @Get('sales/by-plan')
  salesByPlan(@Query() query: StatisticsQueryDto) {
    return this.statistics.salesByPlan(query);
  }

  @Get('memberships/summary')
  membershipsSummary(@Query() query: StatisticsQueryDto) {
    return this.statistics.membershipsSummary(query);
  }

  @Get('memberships/utilization')
  membershipsUtilization(@Query() query: StatisticsQueryDto) {
    return this.statistics.membershipsUtilization(query);
  }

  @Get('memberships/renewals')
  membershipsRenewals(@Query() query: StatisticsQueryDto) {
    return this.statistics.membershipsRenewals(query);
  }

  @Get('classes/summary')
  classesSummary(@Query() query: StatisticsQueryDto) {
    return this.statistics.classesSummary(query);
  }

  @Get('classes/timeseries')
  classesTimeseries(@Query() query: StatisticsQueryDto) {
    return this.statistics.classesTimeseries(query);
  }

  @Get('classes/ranking')
  classesRanking(@Query() query: StatisticsQueryDto) {
    return this.statistics.classesRanking(query);
  }

  @Get('classes/occupancy')
  classesOccupancy(@Query() query: StatisticsQueryDto) {
    return this.statistics.classesOccupancy(query);
  }

  @Patch('classes/attendance/:reservationId')
  markAttendance(
    @Param('reservationId') reservationId: string,
    @Body() body: MarkAttendanceDto,
    @Req() request: any,
  ) {
    return this.statistics.markAttendance(
      reservationId,
      body.status,
      request.user.email,
    );
  }

  @Get('clients/summary')
  clientsSummary(@Query() query: StatisticsQueryDto) {
    return this.statistics.clientsSummary(query);
  }

  @Get('clients/ranking')
  clientsRanking(@Query() query: StatisticsQueryDto) {
    return this.statistics.clientsRanking(query);
  }

  @Get('clients/retention')
  clientsRetention(@Query() query: StatisticsQueryDto) {
    return this.statistics.clientsRetention(query);
  }

  @Get('clients/cohorts')
  clientsCohorts(@Query() query: StatisticsQueryDto) {
    return this.statistics.clientsCohorts(query);
  }

  @Get('clients/segments')
  clientsSegments(@Query() query: StatisticsQueryDto) {
    return this.statistics.clientsSegments(query);
  }

  @Get('operations/alerts')
  operationsAlerts(@Query() query: StatisticsQueryDto) {
    return this.statistics.operationsAlerts(query);
  }

  @Get('data-quality')
  dataQuality(@Query() query: StatisticsQueryDto) {
    return this.statistics.dataQuality(query);
  }

  @Get('options')
  options() {
    return this.statistics.options();
  }

  @Get('export')
  export(@Query() query: StatisticsExportQueryDto) {
    return this.statistics.export(query);
  }
}
