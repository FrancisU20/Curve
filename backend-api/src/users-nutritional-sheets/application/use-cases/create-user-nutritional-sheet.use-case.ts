import {
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateUsersNutritionalSheetDto } from '../../dto/create-users-nutritional-sheet.dto';
import { UserNutritionalSheet } from '../../entities/users-nutritional-sheet.entity';
import { parseNutritionalData } from '../../parse-nutritional-data.helper';
import {
  USER_NUTRITIONAL_SHEET_REPOSITORY,
  UserNutritionalSheetRepositoryPort,
} from '../../domain/ports/user-nutritional-sheet.repository.port';

@Injectable()
export class CreateUserNutritionalSheetUseCase {
  constructor(
    @Inject(USER_NUTRITIONAL_SHEET_REPOSITORY)
    private readonly repository: UserNutritionalSheetRepositoryPort,
  ) {}

  async execute(
    createUsersNutritionalSheetDto: CreateUsersNutritionalSheetDto,
  ): Promise<StandardResponse<UserNutritionalSheet>> {
    try {
      const user = await this.repository.findUserById(
        createUsersNutritionalSheetDto.userId,
      );
      if (!user) {
        throw new NotFoundException('¡El usuario no existe! 😱');
      }

      const newUserNutritionalSheet = this.repository.create({
        user,
        tenant: { id: createUsersNutritionalSheetDto.tenantId } as any,
        userNutritionalData: parseNutritionalData(
          createUsersNutritionalSheetDto.userNutritionalData,
        ),
      });

      await this.repository.save(newUserNutritionalSheet);

      return new StandardResponse<UserNutritionalSheet>(
        true,
        'Ficha nutricional creada correctamente! 🎉',
        newUserNutritionalSheet,
        HttpStatus.CREATED,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      AppLogger.error('Error al crear la hoja nutricional', error);
      throw new InternalServerErrorException(
        '¡Error al crear la ficha nutricional! 😱',
      );
    }
  }
}
