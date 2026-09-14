import {
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdateUsersNutritionalSheetDto } from '../../dto/update-users-nutritional-sheet.dto';
import { UserNutritionalSheet } from '../../entities/users-nutritional-sheet.entity';
import { parseNutritionalData } from '../../parse-nutritional-data.helper';
import {
  USER_NUTRITIONAL_SHEET_REPOSITORY,
  UserNutritionalSheetRepositoryPort,
} from '../../domain/ports/user-nutritional-sheet.repository.port';

@Injectable()
export class UpdateUserNutritionalSheetUseCase {
  constructor(
    @Inject(USER_NUTRITIONAL_SHEET_REPOSITORY)
    private readonly repository: UserNutritionalSheetRepositoryPort,
  ) {}

  async execute(
    id: string,
    updateUsersNutritionalSheetDto: UpdateUsersNutritionalSheetDto,
  ): Promise<StandardResponse<UserNutritionalSheet>> {
    try {
      const userNutritionalSheet = await this.repository.findByIdWithUser(id);
      if (!userNutritionalSheet) {
        throw new NotFoundException(
          '¡No se encontró la ficha nutricional del cliente! 😱',
        );
      }

      await this.repository.updateById(id, {
        ...(updateUsersNutritionalSheetDto.userNutritionalData !==
          undefined && {
          userNutritionalData: parseNutritionalData(
            updateUsersNutritionalSheetDto.userNutritionalData,
          ),
        }),
      });
      const updatedUserNutritionalSheet = await this.repository.findById(id);
      return new StandardResponse<UserNutritionalSheet>(
        true,
        '¡Ficha nutricional actualizada! 🎉',
        updatedUserNutritionalSheet,
        HttpStatus.OK,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      AppLogger.error('Error al actualizar la hoja nutricional', error);
      throw new InternalServerErrorException(
        '¡Error al actualizar la ficha nutricional! 😱',
      );
    }
  }
}
