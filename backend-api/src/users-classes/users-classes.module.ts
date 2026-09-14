import { Module } from '@nestjs/common';
import { UsersClassesService } from './users-classes.service';
import { UsersClassesController } from './users-classes.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { UserClass } from './entities/users-class.entity';
import { ClassAttendance } from './entities/class-attendance.entity';
import { Class } from 'src/classes/entities/class.entity';
import { UsersPlan } from 'src/users-plans/entities/users-plan.entity';
import { USERS_CLASS_REPOSITORY } from './domain/ports/users-class.repository.port';
import { UsersClassTypeOrmRepository } from './infrastructure/persistence/users-class.typeorm-repository';
import {
  CreateUsersClassUseCase,
  FindAllUsersClassesUseCase,
  FindUsersClassUseCase,
  RemoveUsersClassUseCase,
  UpdateUsersClassUseCase,
} from './application/use-cases';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserClass, ClassAttendance, Class, UsersPlan]),
  ],
  controllers: [UsersClassesController],
  providers: [
    UsersClassesService,
    CreateUsersClassUseCase,
    FindAllUsersClassesUseCase,
    FindUsersClassUseCase,
    UpdateUsersClassUseCase,
    RemoveUsersClassUseCase,
    TenantContextService,
    {
      provide: USERS_CLASS_REPOSITORY,
      useClass: UsersClassTypeOrmRepository,
    },
  ],
})
export class UsersClassesModule {}
