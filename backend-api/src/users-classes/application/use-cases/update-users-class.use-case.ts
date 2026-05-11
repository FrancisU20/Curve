import { Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdateUsersClassDto } from '../../dto/update-users-class.dto';
import {
  USERS_CLASS_REPOSITORY,
  UsersClassRepositoryPort,
} from '../../domain/ports/users-class.repository.port';

@Injectable()
export class UpdateUsersClassUseCase {
  constructor(
    @Inject(USERS_CLASS_REPOSITORY)
    private readonly usersClassRepository: UsersClassRepositoryPort,
  ) {}

  async execute(id: string, updateUsersClassDto: UpdateUsersClassDto) {
    try {
      const updatedUserClass =
        await this.usersClassRepository.updateReservation(
          id,
          updateUsersClassDto,
        );
      return new StandardResponse(
        true,
        '¡Clase actualizada con éxito! 🎉',
        updatedUserClass,
        200,
      );
    } catch (error) {
      AppLogger.error('Error al actualizar la clase', error);
      throw new InternalServerErrorException('¡Error al actualizar la clase! 😓');
    }
  }
}
