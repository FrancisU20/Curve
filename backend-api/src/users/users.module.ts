import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmsModule } from 'src/sms/sms.module';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { User } from './entities/user.entity';
import { UserOtpChallenge } from './entities/user-otp-challenge.entity';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { USER_REPOSITORY } from './domain/ports/user.repository.port';
import { UserTypeOrmRepository } from './infrastructure/persistence/user.typeorm-repository';
import { ClientRoleService } from './application/client-role.service';
import {
  CreateUserUseCase,
  RenewPendingUserUseCase,
  FindAllUsersUseCase,
  FindUserUseCase,
  LoginUserUseCase,
  RemoveUserUseCase,
  UpdateUserUseCase,
  CompleteNewPasswordUseCase,
  ConfirmEmailUseCase,
  ConfirmForgotPasswordUseCase,
  UpdateRegisterEmailUseCase,
  NotifyNewPasswordUseCase,
  ResetUserPasswordUseCase,
  SyncUserCognitoUseCase,
  FindPublicMemberUseCase,
  RefreshTokenUseCase,
  SetUserRolesUseCase,
} from './application/use-cases';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserOtpChallenge]), SmsModule],
  controllers: [UsersController],
  providers: [
    UsersService,
    CreateUserUseCase,
    RenewPendingUserUseCase,
    ClientRoleService,
    FindAllUsersUseCase,
    FindUserUseCase,
    UpdateUserUseCase,
    RemoveUserUseCase,
    LoginUserUseCase,
    CompleteNewPasswordUseCase,
    ConfirmEmailUseCase,
    ConfirmForgotPasswordUseCase,
    UpdateRegisterEmailUseCase,
    NotifyNewPasswordUseCase,
    ResetUserPasswordUseCase,
    SyncUserCognitoUseCase,
    FindPublicMemberUseCase,
    RefreshTokenUseCase,
    SetUserRolesUseCase,
    TenantContextService,
    { provide: USER_REPOSITORY, useClass: UserTypeOrmRepository },
  ],
})
export class UsersModule {}
