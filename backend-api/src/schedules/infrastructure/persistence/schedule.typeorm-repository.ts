import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Schedule } from '../../entities/schedule.entity';
import { BranchExerciseType } from 'src/branches/entities/branch-exercise-type.entity';
import { ScheduleRepositoryPort } from '../../domain/ports/schedule.repository.port';
import { cascadeSoftDeleteClassesForSchedules } from 'src/common/persistence/tenancy-cascade-soft-delete.util';

@Injectable()
export class ScheduleTypeOrmRepository implements ScheduleRepositoryPort {
  constructor(
    @InjectRepository(Schedule)
    private readonly scheduleRepository: Repository<Schedule>,
    @InjectRepository(BranchExerciseType)
    private readonly branchExerciseTypeRepository: Repository<BranchExerciseType>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  save(schedule: Partial<Schedule>): Promise<Schedule> {
    return this.scheduleRepository.save(schedule);
  }

  findAll(branchId?: string, exerciseTypeId?: string): Promise<Schedule[]> {
    return this.scheduleRepository.find({
      where: {
        ...(branchId ? { branch: { id: branchId } } : {}),
        ...(exerciseTypeId ? { exerciseType: { id: exerciseTypeId } } : {}),
      },
      relations: ['branch', 'exerciseType'],
    });
  }

  findById(id: string): Promise<Schedule | null> {
    return this.scheduleRepository.findOne({
      where: { id },
      relations: ['branch', 'exerciseType'],
    });
  }

  findDuplicate(
    startHour: string,
    dayCategory: 'H' | 'W' | 'S',
    branchId: string,
    exerciseTypeId: string,
  ): Promise<Schedule | null> {
    return this.scheduleRepository.findOne({
      where: {
        startHour,
        dayCategory,
        branch: { id: branchId },
        exerciseType: { id: exerciseTypeId },
      },
    });
  }

  async isExerciseTypeActiveForBranch(
    branchId: string,
    exerciseTypeId: string,
  ): Promise<boolean> {
    const capability = await this.branchExerciseTypeRepository.findOne({
      where: {
        branch: { id: branchId },
        exerciseType: { id: exerciseTypeId },
        isActive: true,
      },
    });
    return !!capability;
  }

  update(schedule: Schedule, changes: Partial<Schedule>): Promise<Schedule> {
    return this.scheduleRepository.save({ ...schedule, ...changes });
  }

  async deleteById(id: string): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await queryRunner.manager.getRepository(Schedule).softDelete({ id });
      await cascadeSoftDeleteClassesForSchedules(queryRunner, [id]);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
