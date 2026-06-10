import {
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserNutritionalSheet } from '../../entities/users-nutritional-sheet.entity';
import {
  USER_NUTRITIONAL_SHEET_REPOSITORY,
  UserNutritionalSheetRepositoryPort,
} from '../../domain/ports/user-nutritional-sheet.repository.port';

@Injectable()
export class RemoveUserNutritionalSheetUseCase {
  constructor(
    @Inject(USER_NUTRITIONAL_SHEET_REPOSITORY)
    private readonly repository: UserNutritionalSheetRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<UserNutritionalSheet>> {
    try {
      const userNutritionalSheet = await this.repository.findByIdWithUser(id);
      if (!userNutritionalSheet) {
        throw new NotFoundException(
          '¡No se encontró la ficha nutricional del cliente! 😱',
        );
      }

      await this.repository.deleteById(id);

      return new StandardResponse<UserNutritionalSheet>(
        true,
        '¡Ficha nutricional eliminada! 🎉',
        null,
        HttpStatus.OK,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      AppLogger.error('Error al eliminar la hoja nutricional', error);
      throw new InternalServerErrorException(
        '¡Error al eliminar la ficha nutricional! 😱',
      );
    }
  }
}
