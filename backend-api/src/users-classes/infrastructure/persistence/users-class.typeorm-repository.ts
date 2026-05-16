import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { UserClass } from '../../entities/users-class.entity';
import { UsersClassRepositoryPort } from '../../domain/ports/users-class.repository.port';

@Injectable()
export class UsersClassTypeOrmRepository implements UsersClassRepositoryPort {
  constructor(
    @InjectRepository(UserClass)
    private readonly usersClassesRepository: Repository<UserClass>,
  ) {}

  findAll(where: FindOptionsWhere<UserClass>): Promise<UserClass[]> {
    return this.usersClassesRepository.find({
      where,
      relations: ['user', 'class', 'class.schedule'],
      order: { class: { classDate: 'ASC', schedule: { startHour: 'ASC' } } },
    });
  }

  findByIdWithRelations(id: string): Promise<UserClass | null> {
    return this.usersClassesRepository.findOne({
      where: { id },
      relations: ['user', 'class', 'class.schedule'],
    });
  }

  findById(id: string): Promise<UserClass | null> {
    return this.usersClassesRepository.findOne({ where: { id } });
  }

  async deleteById(id: string): Promise<void> {
    await this.usersClassesRepository.delete(id);
  }
}
