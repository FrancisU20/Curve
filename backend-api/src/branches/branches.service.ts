import { Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { Branch } from './entities/branch.entity';
import { BranchExerciseType } from './entities/branch-exercise-type.entity';
import {
  CreateBranchUseCase,
  FindAllBranchesUseCase,
  FindBranchUseCase,
  UpdateBranchUseCase,
  RemoveBranchUseCase,
  AddBranchExerciseTypeUseCase,
  RemoveBranchExerciseTypeUseCase,
  FindBranchExerciseTypesUseCase,
  FindClientBranchesUseCase,
  ClientBranchSummary,
} from './application/use-cases';

@Injectable()
export class BranchesService {
  constructor(
    private readonly createBranchUseCase: CreateBranchUseCase,
    private readonly findAllBranchesUseCase: FindAllBranchesUseCase,
    private readonly findBranchUseCase: FindBranchUseCase,
    private readonly updateBranchUseCase: UpdateBranchUseCase,
    private readonly removeBranchUseCase: RemoveBranchUseCase,
    private readonly addBranchExerciseTypeUseCase: AddBranchExerciseTypeUseCase,
    private readonly removeBranchExerciseTypeUseCase: RemoveBranchExerciseTypeUseCase,
    private readonly findBranchExerciseTypesUseCase: FindBranchExerciseTypesUseCase,
    private readonly findClientBranchesUseCase: FindClientBranchesUseCase,
  ) {}

  create(dto: CreateBranchDto): Promise<StandardResponse<Branch>> {
    return this.createBranchUseCase.execute(dto);
  }

  findAll(tenantId?: string): Promise<StandardResponse<Branch[]>> {
    return this.findAllBranchesUseCase.execute(tenantId);
  }

  findOne(id: string): Promise<StandardResponse<Branch>> {
    return this.findBranchUseCase.execute(id);
  }

  update(id: string, dto: UpdateBranchDto): Promise<StandardResponse<Branch>> {
    return this.updateBranchUseCase.execute(id, dto);
  }

  remove(id: string): Promise<StandardResponse<null>> {
    return this.removeBranchUseCase.execute(id);
  }

  findExerciseTypes(
    branchId: string,
  ): Promise<StandardResponse<BranchExerciseType[]>> {
    return this.findBranchExerciseTypesUseCase.execute(branchId);
  }

  findForClient(
    tenantId: string,
  ): Promise<StandardResponse<ClientBranchSummary[]>> {
    return this.findClientBranchesUseCase.execute(tenantId);
  }

  addExerciseType(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<StandardResponse<BranchExerciseType>> {
    return this.addBranchExerciseTypeUseCase.execute(branchId, exerciseTypeId);
  }

  removeExerciseType(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<StandardResponse<null>> {
    return this.removeBranchExerciseTypeUseCase.execute(
      branchId,
      exerciseTypeId,
    );
  }
}
