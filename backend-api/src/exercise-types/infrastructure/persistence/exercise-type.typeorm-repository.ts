import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExerciseType } from '../../entities/exercise-type.entity';
import { ExerciseTypeRepositoryPort } from '../../domain/ports/exercise-type.repository.port';

@Injectable()
export class ExerciseTypeTypeOrmRepository
  implements ExerciseTypeRepositoryPort
{
  constructor(
    @InjectRepository(ExerciseType)
    private readonly exerciseTypeRepository: Repository<ExerciseType>,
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
    await this.exerciseTypeRepository.softDelete({ id });
  }
}
