import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { UpdateUserDto } from '../../dto/update-user.dto';
import { User } from '../../entities/user.entity';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';
import { toUserProfile } from '../user-profile.mapper';

@Injectable()
export class UpdateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(
    id: string,
    updateUserDto: UpdateUserDto,
    tenantId?: string,
    canChangeEmail = false,
  ): Promise<StandardResponse<User>> {
    try {
      const user = await this.userRepository.findById(id);

      if (!user) {
        throw new NotFoundException('Usuario no encontrado.');
      }

      const { email, ...profile } = toUserProfile(updateUserDto);
      const profileChanges =
        canChangeEmail && email !== undefined ? { ...profile, email } : profile;
      if (Object.keys(profileChanges).length) {
        await this.userRepository.updateById(id, profileChanges);
      }
      const updatedUser = await this.userRepository.findById(id, tenantId);

      return new StandardResponse<User>(
        true,
        'Usuario actualizado con éxito.',
        updatedUser,
        200,
      );
    } catch (error) {
      AppLogger.error('Error no controlado', error);
      throw new InternalServerErrorException(
        '¡Error al actualizar los datos del usuario! 😓',
      );
    }
  }
}
