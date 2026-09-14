import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from 'src/users/entities/user.entity';
import { UserNutritionalSheet } from '../../entities/users-nutritional-sheet.entity';
import { UserNutritionalSheetRepositoryPort } from '../../domain/ports/user-nutritional-sheet.repository.port';

@Injectable()
export class UserNutritionalSheetTypeOrmRepository
  implements UserNutritionalSheetRepositoryPort
{
  constructor(
    @InjectRepository(UserNutritionalSheet)
    private readonly userNutritionalSheetRepository: Repository<UserNutritionalSheet>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  findUserById(userId: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id: userId } });
  }

  create(sheet: Partial<UserNutritionalSheet>): UserNutritionalSheet {
    return this.userNutritionalSheetRepository.create(sheet);
  }

  save(sheet: UserNutritionalSheet): Promise<UserNutritionalSheet> {
    return this.userNutritionalSheetRepository.save(sheet);
  }

  findAll(userId?: string, tenantId?: string): Promise<UserNutritionalSheet[]> {
    return this.userNutritionalSheetRepository.find({
      where: {
        ...(userId ? { user: { id: userId } } : {}),
        ...(tenantId ? { tenant: { id: tenantId } } : {}),
      },
      relations: ['user', 'tenant'],
      order: { createdAt: 'DESC' },
    });
  }

  findLatestByUserAndTenant(
    userId: string,
    tenantId: string,
  ): Promise<UserNutritionalSheet | null> {
    return this.userNutritionalSheetRepository.findOne({
      where: { user: { id: userId }, tenant: { id: tenantId } },
      relations: ['user', 'tenant'],
      order: { createdAt: 'DESC' },
    });
  }

  findByIdWithUser(id: string): Promise<UserNutritionalSheet | null> {
    return this.userNutritionalSheetRepository.findOne({
      where: { id },
      relations: ['user'],
    });
  }

  findById(id: string): Promise<UserNutritionalSheet | null> {
    return this.userNutritionalSheetRepository.findOne({ where: { id } });
  }

  async updateById(
    id: string,
    changes: Partial<UserNutritionalSheet>,
  ): Promise<void> {
    await this.userNutritionalSheetRepository.update(id, changes);
  }

  async deleteById(id: string): Promise<void> {
    await this.userNutritionalSheetRepository.softDelete({ id });
  }
}
