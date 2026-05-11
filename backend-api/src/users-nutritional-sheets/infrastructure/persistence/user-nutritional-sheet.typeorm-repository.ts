import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from 'src/users/entities/user.entity';
import { UpdateUsersNutritionalSheetDto } from '../../dto/update-users-nutritional-sheet.dto';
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

  findAll(): Promise<UserNutritionalSheet[]> {
    return this.userNutritionalSheetRepository.find();
  }

  findLatestByUserId(userId: string): Promise<UserNutritionalSheet | null> {
    return this.userNutritionalSheetRepository.findOne({
      where: { user: { id: userId } },
      relations: ['user'],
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
    updateDto: UpdateUsersNutritionalSheetDto,
  ): Promise<void> {
    // Only update mapped columns — userId is a relation, not a direct column
    const updateData: Partial<UserNutritionalSheet> = {};
    if (updateDto.userNutritionalData !== undefined) {
      updateData.userNutritionalData = updateDto.userNutritionalData;
    }
    await this.userNutritionalSheetRepository.update(id, updateData);
  }

  async deleteById(id: string): Promise<void> {
    await this.userNutritionalSheetRepository.delete({ id });
  }
}
