import { HttpStatus, Inject, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { AppLogger } from 'src/common/logging/app-logger';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { hashPassword } from 'src/common/helpers/password-helper/password-helper';
import { UpdateUserDto } from '../../dto/update-user.dto';
import { User } from '../../entities/user.entity';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

@Injectable()
export class UpdateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(
    id: string,
    updateUserDto: UpdateUserDto,
  ): Promise<StandardResponse<User>> {
    try {
      const user = await this.userRepository.findById(id);

      if (!user) {
        throw new NotFoundException('Usuario no encontrado.');
      }

      if (updateUserDto.password) {
        updateUserDto.password = await hashPassword(updateUserDto.password);
      }

      await this.userRepository.updateById(id, updateUserDto);
      const updatedUser = await this.userRepository.findById(id);

      delete updatedUser.password;

      return new StandardResponse<User>(
        true,
        'Usuario actualizado con éxito.',
        updatedUser,
        200,
      );
    } catch (error) {
      AppLogger.error('Error no controlado', error);
      throw new InternalServerErrorException('¡Error al actualizar los datos del usuario! 😓');
    }
  }
}
