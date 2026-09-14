import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UsersPlan } from '../../entities/users-plan.entity';
import {
  USERS_PLAN_REPOSITORY,
  UsersPlanRepositoryPort,
} from '../../domain/ports/users-plan.repository.port';

@Injectable()
export class RemoveUsersPlanUseCase {
  constructor(
    @Inject(USERS_PLAN_REPOSITORY)
    private readonly usersPlanRepository: UsersPlanRepositoryPort,
  ) {}

  async execute(id: string): Promise<StandardResponse<UsersPlan>> {
    try {
      const usersPlan =
        await this.usersPlanRepository.findByIdWithRelations(id);

      if (!usersPlan) {
        throw new NotFoundException('¡El plan del usuario no existe! 😅');
      }

      await this.usersPlanRepository.softDeleteById(id);

      return new StandardResponse<UsersPlan>(
        true,
        '¡Plan del usuario eliminado con éxito! 🎉',
        usersPlan,
        200,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      AppLogger.error('Error al eliminar el UsersPlan', error);
      throw new InternalServerErrorException(
        '¡Hubo un error al eliminar el plan del usuario! 😓',
      );
    }
  }
}
