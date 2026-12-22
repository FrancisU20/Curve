import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserStatus } from 'src/common/constants/status.enum';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';
import {
  CreateUserUseCase,
  FindAllUsersUseCase,
  FindUserUseCase,
  FindPublicMemberUseCase,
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
  RefreshTokenUseCase,
  SetUserRolesUseCase,
} from './application/use-cases';

@Injectable()
export class UsersService {
  constructor(
    private readonly createUserUseCase: CreateUserUseCase,
    private readonly findAllUsersUseCase: FindAllUsersUseCase,
    private readonly findUserUseCase: FindUserUseCase,
    private readonly findPublicMemberUseCase: FindPublicMemberUseCase,
    private readonly updateUserUseCase: UpdateUserUseCase,
    private readonly removeUserUseCase: RemoveUserUseCase,
    private readonly loginUserUseCase: LoginUserUseCase,
    private readonly completeNewPasswordUseCase: CompleteNewPasswordUseCase,
    private readonly confirmEmailUseCase: ConfirmEmailUseCase,
    private readonly confirmForgotPasswordUseCase: ConfirmForgotPasswordUseCase,
    private readonly updateRegisterEmailUseCase: UpdateRegisterEmailUseCase,
    private readonly notifyNewPasswordUseCase: NotifyNewPasswordUseCase,
    private readonly resetUserPasswordUseCase: ResetUserPasswordUseCase,
    private readonly syncUserCognitoUseCase: SyncUserCognitoUseCase,
    private readonly refreshTokenUseCase: RefreshTokenUseCase,
    private readonly setUserRolesUseCase: SetUserRolesUseCase,
  ) {}

  async create(
    createUserDto: CreateUserDto,
    tenantId?: string,
  ): Promise<StandardResponse<any>> {
    return this.createUserUseCase.execute(createUserDto, tenantId);
  }

  async findAll(
    status?: UserStatus,
    tenantId?: string,
  ): Promise<StandardResponse<User[]>> {
    return this.findAllUsersUseCase.execute(status, tenantId);
  }

  async findPaginated(
    page: number,
    limit: number,
    search?: string,
    status?: UserStatus,
    tenantId?: string,
  ) {
    return this.findAllUsersUseCase.executePaginated(
      page,
      limit,
      search,
      status,
      tenantId,
    );
  }

  async findOne(
    id: string,
    tenantId?: string,
  ): Promise<StandardResponse<User>> {
    return this.findUserUseCase.execute(id, tenantId);
  }

  async findPublic(id: string, tenantId: string) {
    return this.findPublicMemberUseCase.execute(id, tenantId);
  }

  async update(
    id: string,
    updateUserDto: UpdateUserDto,
    tenantId?: string,
    canChangeEmail = false,
  ): Promise<StandardResponse<User>> {
    return this.updateUserUseCase.execute(
      id,
      updateUserDto,
      tenantId,
      canChangeEmail,
    );
  }

  async remove(id: string): Promise<StandardResponse<User>> {
    return this.removeUserUseCase.execute(id);
  }

  async login(
    email: string,
    password: string,
    tenantId?: string,
  ): Promise<StandardResponse<any>> {
    return this.loginUserUseCase.execute(email, password, tenantId);
  }

  async completeNewPassword(
    email: string,
    newPassword: string,
    session: string,
    tenantId?: string,
  ) {
    return this.completeNewPasswordUseCase.execute(
      email,
      newPassword,
      session,
      tenantId,
    );
  }

  async confirmEmail(email: string, code: string) {
    return this.confirmEmailUseCase.execute(email, code);
  }

  async resendConfirmation(email: string) {
    return this.confirmEmailUseCase.resend(email);
  }

  async sendPhoneConfirmation(email: string, phone: string) {
    return this.confirmEmailUseCase.sendPhoneCode(email, phone);
  }

  async confirmPhone(email: string, code: string) {
    return this.confirmEmailUseCase.confirmPhone(email, code);
  }

  async forgotPassword(
    email: string,
    channel: 'email' | 'sms' = 'email',
    phone?: string,
  ) {
    return this.confirmForgotPasswordUseCase.sendOtp(email, channel, phone);
  }

  async notifyNewPassword(email: string, channel: 'sms' | 'email') {
    return this.notifyNewPasswordUseCase.execute(email, channel);
  }

  async confirmForgotPassword(
    email: string,
    code: string,
    newPassword: string,
    channel: 'email' | 'sms' = 'email',
    phone?: string,
  ) {
    return this.confirmForgotPasswordUseCase.confirm(
      email,
      code,
      newPassword,
      channel,
      phone,
    );
  }

  async updateRegisterEmail(
    oldEmail: string,
    newEmail: string,
    password: string,
  ) {
    return this.updateRegisterEmailUseCase.execute(
      oldEmail,
      newEmail,
      password,
    );
  }

  async resetPassword(id: string) {
    return this.resetUserPasswordUseCase.execute(id);
  }

  async syncCognito(id: string) {
    return this.syncUserCognitoUseCase.execute(id);
  }

  async refreshToken(token: string) {
    return this.refreshTokenUseCase.execute(token);
  }

  async setRoles(userId: string, tenantId: string, roles: string[]) {
    return this.setUserRolesUseCase.execute(userId, tenantId, roles);
  }
}
