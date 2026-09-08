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

/**
 * :id siempre significa id de ficha aquí (igual que en PATCH/DELETE) — antes
 * GET /:id interpretaba :id como userId, un contrato ambiguo según el
 * verbo. "Ficha más reciente de este usuario" ahora vive en su propia ruta
 * (FindUserNutritionalSheetUseCase, vía /latest).
 */
@Injectable()
export class FindUserNutritionalSheetByIdUseCase {
  constructor(
    @Inject(USER_NUTRITIONAL_SHEET_REPOSITORY)
    private readonly repository: UserNutritionalSheetRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<UserNutritionalSheet>> {
    try {
      const userNutritionalSheet = await this.repository.findByIdWithUser(id);
      if (!userNutritionalSheet) {
        throw new NotFoundException('¡No se encontró la ficha nutricional! 😱');
      }

      return new StandardResponse<UserNutritionalSheet>(
        true,
        '¡Ficha nutricional encontrada! 🎉',
        userNutritionalSheet,
        HttpStatus.OK,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      AppLogger.error('Error al buscar la ficha nutricional por id', error);
      throw new InternalServerErrorException(
        '¡Error al buscar la ficha nutricional! 😱',
      );
    }
  }
}
