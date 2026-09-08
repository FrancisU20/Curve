import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Branch } from '../../entities/branch.entity';
import { BranchExerciseType } from '../../entities/branch-exercise-type.entity';
import { BranchRepositoryPort } from '../../domain/ports/branch.repository.port';

@Injectable()
export class BranchTypeOrmRepository implements BranchRepositoryPort {
  constructor(
    @InjectRepository(Branch)
    private readonly branchRepository: Repository<Branch>,
    @InjectRepository(BranchExerciseType)
    private readonly branchExerciseTypeRepository: Repository<BranchExerciseType>,
  ) {}

  save(branch: Partial<Branch>): Promise<Branch> {
    return this.branchRepository.save(branch);
  }

  findAll(tenantId?: string): Promise<Branch[]> {
    return this.branchRepository.find({
      where: tenantId ? { tenant: { id: tenantId } } : {},
      relations: ['tenant'],
    });
  }

  findById(id: string): Promise<Branch | null> {
    return this.branchRepository.findOne({
      where: { id },
      relations: ['tenant'],
    });
  }

  update(branch: Branch, changes: Partial<Branch>): Promise<Branch> {
    return this.branchRepository.save({ ...branch, ...changes });
  }

  async deleteById(id: string): Promise<void> {
    await this.branchRepository.softDelete({ id });
  }

  findExerciseTypesByBranch(branchId: string): Promise<BranchExerciseType[]> {
    return this.branchExerciseTypeRepository.find({
      where: { branch: { id: branchId }, isActive: true },
      relations: ['exerciseType'],
    });
  }

  findCapability(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<BranchExerciseType | null> {
    return this.branchExerciseTypeRepository.findOne({
      where: {
        branch: { id: branchId },
        exerciseType: { id: exerciseTypeId },
      },
    });
  }

  async addExerciseType(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<BranchExerciseType> {
    // (branch_id, exercise_type_id) es único de forma incondicional (lo exige
    // la futura FK compuesta desde schedules), así que reactivar una fila
    // existente en vez de insertar una nueva evita violar esa unicidad.
    const existing = await this.findCapability(branchId, exerciseTypeId);
    if (existing) {
      return this.branchExerciseTypeRepository.save({
        ...existing,
        isActive: true,
      });
    }
    const capability = this.branchExerciseTypeRepository.create({
      branch: { id: branchId } as Branch,
      exerciseType: { id: exerciseTypeId } as any,
    });
    return this.branchExerciseTypeRepository.save(capability);
  }

  async removeExerciseType(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<void> {
    await this.branchExerciseTypeRepository.update(
      { branch: { id: branchId }, exerciseType: { id: exerciseTypeId } } as any,
      { isActive: false },
    );
  }
}
