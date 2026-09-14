import {
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { User } from '../../entities/user.entity';
import {
  USER_REPOSITORY,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';

@Injectable()
export class FindUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(
    id: string,
    tenantId?: string,
  ): Promise<StandardResponse<User>> {
    const user = await this.userRepository.findById(id, tenantId);

    if (!user) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    return new StandardResponse<User>(
      true,
      'Usuario encontrado con éxito.',
      user,
      HttpStatus.OK,
    );
  }
}
