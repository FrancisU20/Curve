import { PartialType } from '@nestjs/mapped-types';
import { CreateUsersNutritionalSheetDto } from './create-users-nutritional-sheet.dto';

export class UpdateUsersNutritionalSheetDto extends PartialType(
  CreateUsersNutritionalSheetDto,
) {}
