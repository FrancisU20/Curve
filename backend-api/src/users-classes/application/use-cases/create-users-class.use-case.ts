import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateUsersClassDto } from '../../dto/create-users-class.dto';
import {
  USERS_CLASS_REPOSITORY,
  UsersClassRepositoryPort,
} from '../../domain/ports/users-class.repository.port';

@Injectable()
export class CreateUsersClassUseCase {
  constructor(
    @Inject(USERS_CLASS_REPOSITORY)
    private readonly usersClassRepository: UsersClassRepositoryPort,
  ) {}

  async execute(createUsersClassDto: CreateUsersClassDto) {
    try {
      const userClassWithRelations =
        await this.usersClassRepository.createReservation(createUsersClassDto);
      return new StandardResponse(
        true,
        '¡Clase reservada con éxito! 🎉',
        userClassWithRelations,
        201,
      );
    } catch (error) {
      AppLogger.error('Error al reservar la clase', error);
      if (error?.status) throw error;
      throw new BadRequestException('No se pudo reservar la clase. Intenta de nuevo.');
    }
  }
}
