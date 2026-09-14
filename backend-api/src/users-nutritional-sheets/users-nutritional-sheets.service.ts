import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateUsersNutritionalSheetDto } from './dto/create-users-nutritional-sheet.dto';
import { UpdateUsersNutritionalSheetDto } from './dto/update-users-nutritional-sheet.dto';
import { UserNutritionalSheet } from './entities/users-nutritional-sheet.entity';
import {
  CreateUserNutritionalSheetUseCase,
  FindAllUserNutritionalSheetsUseCase,
  FindUserNutritionalSheetUseCase,
  FindUserNutritionalSheetByIdUseCase,
  RemoveUserNutritionalSheetUseCase,
  UpdateUserNutritionalSheetUseCase,
} from './application/use-cases';

@Injectable()
export class UsersNutritionalSheetsService {
  constructor(
    private readonly createUserNutritionalSheetUseCase: CreateUserNutritionalSheetUseCase,
    private readonly findAllUserNutritionalSheetsUseCase: FindAllUserNutritionalSheetsUseCase,
    private readonly findUserNutritionalSheetUseCase: FindUserNutritionalSheetUseCase,
    private readonly findUserNutritionalSheetByIdUseCase: FindUserNutritionalSheetByIdUseCase,
    private readonly updateUserNutritionalSheetUseCase: UpdateUserNutritionalSheetUseCase,
    private readonly removeUserNutritionalSheetUseCase: RemoveUserNutritionalSheetUseCase,
  ) {}

  async create(
    createUsersNutritionalSheetDto: CreateUsersNutritionalSheetDto,
  ): Promise<StandardResponse<UserNutritionalSheet>> {
    return this.createUserNutritionalSheetUseCase.execute(
      createUsersNutritionalSheetDto,
    );
  }

  async findAll(
    userId?: string,
    tenantId?: string,
  ): Promise<StandardResponse<UserNutritionalSheet[]>> {
    return this.findAllUserNutritionalSheetsUseCase.execute(userId, tenantId);
  }

  async findLatest(
    userId: string,
    tenantId: string,
  ): Promise<StandardResponse<UserNutritionalSheet>> {
    return this.findUserNutritionalSheetUseCase.execute(userId, tenantId);
  }

  async findOne(id: string): Promise<StandardResponse<UserNutritionalSheet>> {
    return this.findUserNutritionalSheetByIdUseCase.execute(id);
  }

  async update(
    id: string,
    updateUsersNutritionalSheetDto: UpdateUsersNutritionalSheetDto,
  ): Promise<StandardResponse<UserNutritionalSheet>> {
    return this.updateUserNutritionalSheetUseCase.execute(
      id,
      updateUsersNutritionalSheetDto,
    );
  }

  async remove(id: string): Promise<StandardResponse<UserNutritionalSheet>> {
    return this.removeUserNutritionalSheetUseCase.execute(id);
  }
}
