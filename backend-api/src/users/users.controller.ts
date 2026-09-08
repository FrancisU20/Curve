import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Headers,
  HttpCode,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { Public } from 'src/auth/public.decorator';
import { UserStatus } from 'src/common/constants/status.enum';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { LoginUserDto } from './dto/login-user.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Public()
  @Post()
  async create(@Body() createUserDto: CreateUserDto) {
    return await this.usersService.create(createUserDto);
  }

  @Public()
  @Post('/login')
  @HttpCode(200)
  async login(
    @Body() loginUserDto: LoginUserDto,
    @Headers('x-tenant-id') tenantId?: string,
  ) {
    return await this.usersService.login(
      loginUserDto.email,
      loginUserDto.password,
      tenantId,
    );
  }

  @Public()
  /** Complete the NEW_PASSWORD_REQUIRED Cognito challenge */
  @Post('/complete-new-password')
  @HttpCode(200)
  async completeNewPassword(
    @Body('email') email: string,
    @Body('newPassword') newPassword: string,
    @Body('session') session: string,
    @Headers('x-tenant-id') tenantId?: string,
  ) {
    return await this.usersService.completeNewPassword(
      email,
      newPassword,
      session,
      tenantId,
    );
  }

  @Public()
  /** Confirm email OTP after registration */
  @Post('/confirm-email')
  @HttpCode(200)
  async confirmEmail(@Body('email') email: string, @Body('code') code: string) {
    return await this.usersService.confirmEmail(email, code);
  }

  @Public()
  /** Resend verification OTP */
  @Post('/resend-confirmation')
  @HttpCode(200)
  async resendConfirmation(@Body('email') email: string) {
    return await this.usersService.resendConfirmation(email);
  }

  @Public()
  /** Send registration OTP by SMS if email OTP did not arrive */
  @Post('/send-phone-confirmation')
  @HttpCode(200)
  async sendPhoneConfirmation(
    @Body('email') email: string,
    @Body('phone') phone: string,
  ) {
    return await this.usersService.sendPhoneConfirmation(email, phone);
  }

  @Public()
  /** Confirm registration using SMS OTP */
  @Post('/confirm-phone')
  @HttpCode(200)
  async confirmPhone(@Body('email') email: string, @Body('code') code: string) {
    return await this.usersService.confirmPhone(email, code);
  }

  @Public()
  /** Change email during registration (before OTP confirmation) + resend OTP */
  @Post('/update-register-email')
  @HttpCode(200)
  async updateRegisterEmail(
    @Body('oldEmail') oldEmail: string,
    @Body('newEmail') newEmail: string,
    @Body('password') password: string,
  ) {
    return await this.usersService.updateRegisterEmail(
      oldEmail,
      newEmail,
      password,
    );
  }

  @Public()
  /** Step 1 — trigger forgot-password OTP (channel: 'email' | 'sms') */
  @Post('/forgot-password')
  @HttpCode(200)
  async forgotPassword(
    @Body('email') email: string,
    @Body('phone') phone: string,
    @Body('channel') channel: 'email' | 'sms' = 'email',
  ) {
    return await this.usersService.forgotPassword(email, channel, phone);
  }

  @Public()
  /** Send new-password notification (SMS or email) for NEW_PASSWORD_REQUIRED flow */
  @Post('/notify-new-password')
  @HttpCode(200)
  async notifyNewPassword(
    @Body('email') email: string,
    @Body('channel') channel: 'sms' | 'email',
  ) {
    return await this.usersService.notifyNewPassword(email, channel);
  }

  @Public()
  @Post('/refresh-token')
  @HttpCode(200)
  async refreshToken(@Body('refreshToken') refreshToken: string) {
    return this.usersService.refreshToken(refreshToken);
  }

  @Public()
  /** Step 2 — confirm OTP + set new password */
  @Post('/confirm-forgot-password')
  @HttpCode(200)
  async confirmForgotPassword(
    @Body('email') email: string,
    @Body('phone') phone: string,
    @Body('channel') channel: 'email' | 'sms' = 'email',
    @Body('code') code: string,
    @Body('newPassword') newPassword: string,
  ) {
    return await this.usersService.confirmForgotPassword(
      email,
      code,
      newPassword,
      channel,
      phone,
    );
  }

  @Get()
  async findAll(
    @Query('status') status?: UserStatus,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    if (page !== undefined || limit !== undefined) {
      const p = Math.max(1, parseInt(page ?? '1', 10));
      const l = Math.min(100, Math.max(1, parseInt(limit ?? '20', 10)));
      return await this.usersService.findPaginated(p, l, search, status);
    }
    return await this.usersService.findAll(status);
  }

  @Public()
  @Get('public/:id')
  findPublic(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('tenantId', ParseUUIDPipe) tenantId: string,
  ) {
    return this.usersService.findPublic(id, tenantId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post(':id/reset-password')
  @HttpCode(200)
  resetPassword(@Param('id') id: string) {
    return this.usersService.resetPassword(id);
  }

  @Post(':id/sync-cognito')
  @HttpCode(200)
  syncCognito(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.syncCognito(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.usersService.remove(id);
  }
}
