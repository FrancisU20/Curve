import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateUsersNutritionalSheetDto } from './dto/create-users-nutritional-sheet.dto';
import { UpdateUsersNutritionalSheetDto } from './dto/update-users-nutritional-sheet.dto';
import { UserNutritionalSheet } from './entities/users-nutritional-sheet.entity';
import {
  CreateUserNutritionalSheetUseCase,
  FindAllUserNutritionalSheetsUseCase,
  FindUserNutritionalSheetUseCase,
  RemoveUserNutritionalSheetUseCase,
  UpdateUserNutritionalSheetUseCase,
} from './application/use-cases';

@Injectable()
export class UsersNutritionalSheetsService {
  constructor(
    private readonly createUserNutritionalSheetUseCase: CreateUserNutritionalSheetUseCase,
    private readonly findAllUserNutritionalSheetsUseCase: FindAllUserNutritionalSheetsUseCase,
    private readonly findUserNutritionalSheetUseCase: FindUserNutritionalSheetUseCase,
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
  ): Promise<StandardResponse<UserNutritionalSheet[]>> {
    return this.findAllUserNutritionalSheetsUseCase.execute(userId);
  }

  async findOne(
    userId: string,
  ): Promise<StandardResponse<UserNutritionalSheet>> {
    return this.findUserNutritionalSheetUseCase.execute(userId);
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
