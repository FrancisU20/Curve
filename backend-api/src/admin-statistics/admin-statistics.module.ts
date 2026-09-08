import { Module } from '@nestjs/common';
import { AdminStatisticsController } from './admin-statistics.controller';
import { AdminStatisticsService } from './admin-statistics.service';
import { RolesGuard } from 'src/auth/roles.guard';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { AttendanceService } from './attendance.service';
import { ClassStatisticsService } from './services/class-statistics.service';
import { ClientStatisticsService } from './services/client-statistics.service';
import { MembershipStatisticsService } from './services/membership-statistics.service';
import { OperationsStatisticsService } from './services/operations-statistics.service';
import { SalesStatisticsService } from './services/sales-statistics.service';

@Module({
  controllers: [AdminStatisticsController],
  providers: [
    AdminStatisticsService,
    AttendanceService,
    SalesStatisticsService,
    MembershipStatisticsService,
    ClassStatisticsService,
    ClientStatisticsService,
    OperationsStatisticsService,
    RolesGuard,
    TenantContextService,
  ],
})
export class AdminStatisticsModule {}
