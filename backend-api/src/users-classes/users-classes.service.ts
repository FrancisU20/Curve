import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserClassStatus } from 'src/common/constants/status.enum';
import { CreateUsersClassDto } from './dto/create-users-class.dto';
import { UpdateUsersClassDto } from './dto/update-users-class.dto';
import { UserClass } from './entities/users-class.entity';
import {
  CreateUsersClassUseCase,
  FindAllUsersClassesUseCase,
  FindUsersClassUseCase,
  RemoveUsersClassUseCase,
  UpdateUsersClassUseCase,
} from './application/use-cases';

@Injectable()
export class UsersClassesService {
  constructor(
    private readonly createUsersClassUseCase: CreateUsersClassUseCase,
    private readonly findAllUsersClassesUseCase: FindAllUsersClassesUseCase,
    private readonly findUsersClassUseCase: FindUsersClassUseCase,
    private readonly updateUsersClassUseCase: UpdateUsersClassUseCase,
    private readonly removeUsersClassUseCase: RemoveUsersClassUseCase,
  ) {}

  async create(createUsersClassDto: CreateUsersClassDto) {
    return this.createUsersClassUseCase.execute(createUsersClassDto);
  }

  async findAll(
    userId?: string,
    status?: UserClassStatus,
    startAt?: string,
    classId?: string,
  ): Promise<StandardResponse<UserClass[]>> {
    return this.findAllUsersClassesUseCase.execute(
      userId,
      status,
      startAt,
      classId,
    );
  }

  async findOne(id: string) {
    return this.findUsersClassUseCase.execute(id);
  }

  async update(id: string, updateUsersClassDto: UpdateUsersClassDto) {
    return this.updateUsersClassUseCase.execute(id, updateUsersClassDto);
  }

  async remove(id: string) {
    return this.removeUsersClassUseCase.execute(id);
  }
}
