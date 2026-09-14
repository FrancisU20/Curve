import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ExerciseType } from '../../entities/exercise-type.entity';
import { ExerciseTypeRepositoryPort } from '../../domain/ports/exercise-type.repository.port';
import { cascadeSoftDeleteExerciseType } from 'src/common/persistence/tenancy-cascade-soft-delete.util';

@Injectable()
export class ExerciseTypeTypeOrmRepository
  implements ExerciseTypeRepositoryPort
{
  constructor(
    @InjectRepository(ExerciseType)
    private readonly exerciseTypeRepository: Repository<ExerciseType>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  save(exerciseType: Partial<ExerciseType>): Promise<ExerciseType> {
    return this.exerciseTypeRepository.save(exerciseType);
  }

  findAll(tenantId?: string): Promise<ExerciseType[]> {
    return this.exerciseTypeRepository.find({
      where: tenantId ? { tenant: { id: tenantId } } : {},
      relations: ['tenant'],
    });
  }

  findById(id: string): Promise<ExerciseType | null> {
    return this.exerciseTypeRepository.findOne({
      where: { id },
      relations: ['tenant'],
    });
  }

  findByTenantAndCode(
    tenantId: string,
    code: string,
  ): Promise<ExerciseType | null> {
    return this.exerciseTypeRepository.findOne({
      where: { tenant: { id: tenantId }, code },
    });
  }

  update(
    exerciseType: ExerciseType,
    changes: Partial<ExerciseType>,
  ): Promise<ExerciseType> {
    return this.exerciseTypeRepository.save({ ...exerciseType, ...changes });
  }

  async deleteById(id: string): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await queryRunner.manager.getRepository(ExerciseType).softDelete({ id });
      await cascadeSoftDeleteExerciseType(queryRunner, id);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
