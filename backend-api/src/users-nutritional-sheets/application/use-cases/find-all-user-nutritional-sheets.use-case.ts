import {
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserNutritionalSheet } from '../../entities/users-nutritional-sheet.entity';
import {
  USER_NUTRITIONAL_SHEET_REPOSITORY,
  UserNutritionalSheetRepositoryPort,
} from '../../domain/ports/user-nutritional-sheet.repository.port';

@Injectable()
export class FindAllUserNutritionalSheetsUseCase {
  constructor(
    @Inject(USER_NUTRITIONAL_SHEET_REPOSITORY)
    private readonly repository: UserNutritionalSheetRepositoryPort,
  ) {}

  async execute(
    userId?: string,
    tenantId?: string,
  ): Promise<StandardResponse<UserNutritionalSheet[]>> {
    try {
      const usersNutritionalSheets = await this.repository.findAll(
        userId,
        tenantId,
      );
      return new StandardResponse<UserNutritionalSheet[]>(
        true,
        '¡Fichas nutricionales encontradas! 🎉',
        usersNutritionalSheets,
        HttpStatus.OK,
      );
    } catch (error) {
      AppLogger.error('Error al buscar la hoja nutricional', error);
      throw new InternalServerErrorException(
        '¡Error al buscar las fichas nutricionales! 😱',
      );
    }
  }
}
