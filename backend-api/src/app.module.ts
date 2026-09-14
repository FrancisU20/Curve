import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { CognitoModule } from './cognito/cognito.module';
import { SmsModule } from './sms/sms.module';
import { UsersModule } from './users/users.module';
import { ClassesModule } from './classes/classes.module';
import { PlansModule } from './plans/plans.module';
import { PaymentMethodsModule } from './payment-methods/payment-methods.module';
import { UsersClassesModule } from './users-classes/users-classes.module';
import { UsersPlansModule } from './users-plans/users-plans.module';
import { UsersNutritionalSheetsModule } from './users-nutritional-sheets/users-nutritional-sheets.module';
import { SchedulesModule } from './schedules/schedules.module';
import { DatabaseModule } from './database/database.module';
import { HealthCheckModule } from './health-check/health-check.module';
import { FileAssetModule } from './file-asset/file-asset.module';
import { S3Module } from './s3/s3.module';
import { AdminStatisticsModule } from './admin-statistics/admin-statistics.module';
import { TenantsModule } from './tenants/tenants.module';
import { BranchesModule } from './branches/branches.module';
import { ExerciseTypesModule } from './exercise-types/exercise-types.module';

@Module({
  imports: [
    AuthModule,
    CognitoModule,
    SmsModule,
    UsersModule,
    ClassesModule,
    PlansModule,
    PaymentMethodsModule,
    UsersClassesModule,
    UsersPlansModule,
    UsersNutritionalSheetsModule,
    SchedulesModule,
    DatabaseModule,
    HealthCheckModule,
    FileAssetModule,
    S3Module,
    AdminStatisticsModule,
    TenantsModule,
    BranchesModule,
    ExerciseTypesModule,
  ],
})
export class AppModule {}
