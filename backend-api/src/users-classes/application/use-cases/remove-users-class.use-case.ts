import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UserClassStatus } from 'src/common/constants/status.enum';
import {
  USERS_CLASS_REPOSITORY,
  UsersClassRepositoryPort,
} from '../../domain/ports/users-class.repository.port';
import { UpdateUsersClassUseCase } from './update-users-class.use-case';

@Injectable()
export class RemoveUsersClassUseCase {
  constructor(
    @Inject(USERS_CLASS_REPOSITORY)
    private readonly usersClassRepository: UsersClassRepositoryPort,
    private readonly updateUsersClassUseCase: UpdateUsersClassUseCase,
  ) {}

  async execute(id: string) {
    try {
      const userClass = await this.usersClassRepository.findById(id);

      if (!userClass) {
        throw new NotFoundException('¡Clase reservada no encontrada! 😓');
      }

      // Eliminar una reserva vigente debe compensar cupo y crédito igual
      // que cancelarla — antes el DELETE físico no lo hacía. Reutiliza la
      // misma lógica de cancelación (cupo, tipo correcto, reapertura del
      // plan si corresponde) en vez de duplicarla; si ya estaba cancelada o
      // completada no hay nada que compensar.
      if (userClass.status === UserClassStatus.SCHEDULED) {
        await this.updateUsersClassUseCase.execute(id, {
          status: UserClassStatus.CANCELLED,
        });
      }

      await this.usersClassRepository.deleteById(id);

      return new StandardResponse(
        true,
        '¡Clase reservada eliminada con éxito! 🎉',
        null,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      AppLogger.error('Error al eliminar la clase reservada', error);
      throw new InternalServerErrorException(
        '¡Error al eliminar la clase reservada! 😓',
      );
    }
  }
}
