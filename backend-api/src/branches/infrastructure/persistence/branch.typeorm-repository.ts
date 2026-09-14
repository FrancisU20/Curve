import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Branch } from '../../entities/branch.entity';
import { BranchExerciseType } from '../../entities/branch-exercise-type.entity';
import {
  BranchExerciseTypeAvailability,
  BranchRepositoryPort,
} from '../../domain/ports/branch.repository.port';
import { cascadeSoftDeleteBranch } from 'src/common/persistence/tenancy-cascade-soft-delete.util';

@Injectable()
export class BranchTypeOrmRepository implements BranchRepositoryPort {
  constructor(
    @InjectRepository(Branch)
    private readonly branchRepository: Repository<Branch>,
    @InjectRepository(BranchExerciseType)
    private readonly branchExerciseTypeRepository: Repository<BranchExerciseType>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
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
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await queryRunner.manager.getRepository(Branch).softDelete({ id });
      await cascadeSoftDeleteBranch(queryRunner, id);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  findExerciseTypesByBranch(branchId: string): Promise<BranchExerciseType[]> {
    return this.branchExerciseTypeRepository.find({
      where: { branch: { id: branchId }, isActive: true },
      relations: ['exerciseType'],
    });
  }

  findActiveExerciseTypesForBranches(
    branchIds: string[],
  ): Promise<BranchExerciseType[]> {
    if (!branchIds.length) return Promise.resolve([]);
    return this.branchExerciseTypeRepository.find({
      where: { branch: { id: In(branchIds) }, isActive: true },
      relations: ['branch', 'exerciseType'],
    });
  }

  async findUpcomingAvailability(
    branchIds: string[],
  ): Promise<BranchExerciseTypeAvailability[]> {
    if (!branchIds.length) return [];
    const rows = await this.dataSource.query(
      `SELECT DISTINCT s.branch_id AS "branchId", s.exercise_type_id AS "exerciseTypeId"
       FROM classes cl
       JOIN schedules s ON s.id = cl.schedule_id
       WHERE cl.deleted_at IS NULL AND s.deleted_at IS NULL
         AND (cl.class_date + s.start_hour) AT TIME ZONE 'America/Guayaquil' > now() + INTERVAL '2 hours'
         AND cl.available_classes > 0
         AND s.branch_id = ANY($1)`,
      [branchIds],
    );
    return rows;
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
