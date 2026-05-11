import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { USER_REPOSITORY } from './domain/ports/user.repository.port';
import { UserTypeOrmRepository } from './infrastructure/persistence/user.typeorm-repository';
import {
  CreateUserUseCase,
  FindAllUsersUseCase,
  FindUserUseCase,
  LoginUserUseCase,
  RemoveUserUseCase,
  UpdateUserUseCase,
  CompleteNewPasswordUseCase,
  ConfirmEmailUseCase,
  ConfirmForgotPasswordUseCase,
  UpdateRegisterEmailUseCase,
} from './application/use-cases';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [UsersController],
  providers: [
    UsersService,
    CreateUserUseCase,
    FindAllUsersUseCase,
    FindUserUseCase,
    UpdateUserUseCase,
    RemoveUserUseCase,
    LoginUserUseCase,
    CompleteNewPasswordUseCase,
    ConfirmEmailUseCase,
    ConfirmForgotPasswordUseCase,
    UpdateRegisterEmailUseCase,
    { provide: USER_REPOSITORY, useClass: UserTypeOrmRepository },
  ],
})
export class UsersModule {}
