import { Controller, Get } from '@nestjs/common';
import { Public } from 'src/auth/public.decorator';
import { HealthCheckService } from './health-check.service';

@Controller('health-check')
export class HealthCheckController {
  constructor(private readonly healthCheckService: HealthCheckService) {}

  @Public()
  @Get('/health')
  getHealth() {
    return this.healthCheckService.healthCheck();
  }
}
