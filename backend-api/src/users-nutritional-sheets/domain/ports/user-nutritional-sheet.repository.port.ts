import { User } from 'src/users/entities/user.entity';
import { UpdateUsersNutritionalSheetDto } from '../../dto/update-users-nutritional-sheet.dto';
import { UserNutritionalSheet } from '../../entities/users-nutritional-sheet.entity';

export const USER_NUTRITIONAL_SHEET_REPOSITORY = Symbol(
  'USER_NUTRITIONAL_SHEET_REPOSITORY',
);

export interface UserNutritionalSheetRepositoryPort {
  findUserById(userId: string): Promise<User | null>;
  create(sheet: Partial<UserNutritionalSheet>): UserNutritionalSheet;
  save(sheet: UserNutritionalSheet): Promise<UserNutritionalSheet>;
  findAll(): Promise<UserNutritionalSheet[]>;
  findLatestByUserId(userId: string): Promise<UserNutritionalSheet | null>;
  findByIdWithUser(id: string): Promise<UserNutritionalSheet | null>;
  findById(id: string): Promise<UserNutritionalSheet | null>;
  updateById(
    id: string,
    updateDto: UpdateUsersNutritionalSheetDto,
  ): Promise<void>;
  deleteById(id: string): Promise<void>;
}
