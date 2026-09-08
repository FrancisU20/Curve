import { Module } from '@nestjs/common';
import { UsersNutritionalSheetsService } from './users-nutritional-sheets.service';
import { UsersNutritionalSheetsController } from './users-nutritional-sheets.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { UserNutritionalSheet } from './entities/users-nutritional-sheet.entity';
import { User } from 'src/users/entities/user.entity';
import { USER_NUTRITIONAL_SHEET_REPOSITORY } from './domain/ports/user-nutritional-sheet.repository.port';
import { UserNutritionalSheetTypeOrmRepository } from './infrastructure/persistence/user-nutritional-sheet.typeorm-repository';
import {
  CreateUserNutritionalSheetUseCase,
  FindAllUserNutritionalSheetsUseCase,
  FindUserNutritionalSheetUseCase,
  FindUserNutritionalSheetByIdUseCase,
  RemoveUserNutritionalSheetUseCase,
  UpdateUserNutritionalSheetUseCase,
} from './application/use-cases';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserNutritionalSheet]),
    TypeOrmModule.forFeature([User]),
  ],
  controllers: [UsersNutritionalSheetsController],
  providers: [
    UsersNutritionalSheetsService,
    CreateUserNutritionalSheetUseCase,
    FindAllUserNutritionalSheetsUseCase,
    FindUserNutritionalSheetUseCase,
    FindUserNutritionalSheetByIdUseCase,
    UpdateUserNutritionalSheetUseCase,
    RemoveUserNutritionalSheetUseCase,
    TenantContextService,
    {
      provide: USER_NUTRITIONAL_SHEET_REPOSITORY,
      useClass: UserNutritionalSheetTypeOrmRepository,
    },
  ],
})
export class UsersNutritionalSheetsModule {}
