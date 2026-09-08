import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { BranchesService } from './branches.service';
import { BranchesController } from './branches.controller';
import { Branch } from './entities/branch.entity';
import { BranchExerciseType } from './entities/branch-exercise-type.entity';
import { BRANCH_REPOSITORY } from './domain/ports/branch.repository.port';
import { BranchTypeOrmRepository } from './infrastructure/persistence/branch.typeorm-repository';
import {
  CreateBranchUseCase,
  FindAllBranchesUseCase,
  FindBranchUseCase,
  UpdateBranchUseCase,
  RemoveBranchUseCase,
  AddBranchExerciseTypeUseCase,
  RemoveBranchExerciseTypeUseCase,
  FindBranchExerciseTypesUseCase,
} from './application/use-cases';

@Module({
  imports: [TypeOrmModule.forFeature([Branch, BranchExerciseType])],
  controllers: [BranchesController],
  providers: [
    BranchesService,
    CreateBranchUseCase,
    FindAllBranchesUseCase,
    FindBranchUseCase,
    UpdateBranchUseCase,
    RemoveBranchUseCase,
    AddBranchExerciseTypeUseCase,
    RemoveBranchExerciseTypeUseCase,
    FindBranchExerciseTypesUseCase,
    TenantContextService,
    {
      provide: BRANCH_REPOSITORY,
      useClass: BranchTypeOrmRepository,
    },
  ],
  exports: [BRANCH_REPOSITORY],
})
export class BranchesModule {}
