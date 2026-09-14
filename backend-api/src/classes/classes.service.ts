import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { Class } from './entities/class.entity';
import {
  CreateClassUseCase,
  FindAllClassesUseCase,
  FindClassUseCase,
  RemoveClassUseCase,
  UpdateClassUseCase,
} from './application/use-cases';

@Injectable()
export class ClassesService {
  constructor(
    private readonly createClassUseCase: CreateClassUseCase,
    private readonly findAllClassesUseCase: FindAllClassesUseCase,
    private readonly findClassUseCase: FindClassUseCase,
    private readonly updateClassUseCase: UpdateClassUseCase,
    private readonly removeClassUseCase: RemoveClassUseCase,
  ) {}

  async create(
    createClassDto: CreateClassDto,
  ): Promise<StandardResponse<Class[]>> {
    return this.createClassUseCase.execute(createClassDto);
  }

  async findAll(tenantId?: string): Promise<StandardResponse<Class[]>> {
    return this.findAllClassesUseCase.execute(tenantId);
  }

  async findOne(id: string): Promise<StandardResponse<Class>> {
    return this.findClassUseCase.execute(id);
  }

  async update(
    id: string,
    updateClassDto: UpdateClassDto,
  ): Promise<StandardResponse<Class>> {
    return this.updateClassUseCase.execute(id, updateClassDto);
  }

  async remove(id: string): Promise<StandardResponse<Class>> {
    return this.removeClassUseCase.execute(id);
  }
}
