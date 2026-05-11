import {
  Controller, Get, Post, Body, Patch, Param, Delete,
  HttpCode, Query,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { LoginUserDto } from './dto/login-user.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  async create(@Body() createUserDto: CreateUserDto) {
    return await this.usersService.create(createUserDto);
  }

  @Post('/login')
  @HttpCode(200)
  async login(@Body() loginUserDto: LoginUserDto) {
    return await this.usersService.login(
      loginUserDto.email,
      loginUserDto.password,
      loginUserDto.deviceId,
    );
  }

  /** Complete the NEW_PASSWORD_REQUIRED Cognito challenge */
  @Post('/complete-new-password')
  @HttpCode(200)
  async completeNewPassword(
    @Body('email')       email: string,
    @Body('newPassword') newPassword: string,
    @Body('session')     session: string,
  ) {
    return await this.usersService.completeNewPassword(email, newPassword, session);
  }

  /** Confirm email OTP after registration */
  @Post('/confirm-email')
  @HttpCode(200)
  async confirmEmail(
    @Body('email') email: string,
    @Body('code')  code: string,
  ) {
    return await this.usersService.confirmEmail(email, code);
  }

  /** Resend verification OTP */
  @Post('/resend-confirmation')
  @HttpCode(200)
  async resendConfirmation(@Body('email') email: string) {
    return await this.usersService.resendConfirmation(email);
  }

  /** Change email during registration (before OTP confirmation) + resend OTP */
  @Post('/update-register-email')
  @HttpCode(200)
  async updateRegisterEmail(
    @Body('oldEmail')  oldEmail: string,
    @Body('newEmail')  newEmail: string,
    @Body('password')  password: string,
  ) {
    return await this.usersService.updateRegisterEmail(oldEmail, newEmail, password);
  }

  /** Step 1 — trigger forgot-password OTP email */
  @Post('/forgot-password')
  @HttpCode(200)
  async forgotPassword(@Body('email') email: string) {
    return await this.usersService.forgotPassword(email);
  }

  /** Step 2 — confirm OTP + set new password */
  @Post('/confirm-forgot-password')
  @HttpCode(200)
  async confirmForgotPassword(
    @Body('email')       email: string,
    @Body('code')        code: string,
    @Body('newPassword') newPassword: string,
  ) {
    return await this.usersService.confirmForgotPassword(email, code, newPassword);
  }

  @Get()
  async findAll(
    @Query('status') status?: string,
    @Query('page')   page?: string,
    @Query('limit')  limit?: string,
    @Query('search') search?: string,
  ) {
    if (page !== undefined || limit !== undefined) {
      const p = Math.max(1, parseInt(page ?? '1', 10));
      const l = Math.min(100, Math.max(1, parseInt(limit ?? '20', 10)));
      return await this.usersService.findPaginated(p, l, search, status);
    }
    return await this.usersService.findAll(status);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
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
