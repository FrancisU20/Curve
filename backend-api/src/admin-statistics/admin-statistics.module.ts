import { Module } from '@nestjs/common';
import { AdminStatisticsController } from './admin-statistics.controller';
import { AdminStatisticsService } from './admin-statistics.service';
import { RolesGuard } from 'src/auth/roles.guard';

@Module({
  controllers: [AdminStatisticsController],
  providers: [AdminStatisticsService, RolesGuard],
})
export class AdminStatisticsModule {}
