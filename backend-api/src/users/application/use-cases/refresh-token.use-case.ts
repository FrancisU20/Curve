import {
  BadRequestException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CognitoService } from 'src/cognito/cognito.service';

@Injectable()
export class RefreshTokenUseCase {
  constructor(private readonly cognito: CognitoService) {}

  async execute(
    refreshToken: string,
  ): Promise<StandardResponse<{ accessToken: string }>> {
    if (!refreshToken) {
      throw new BadRequestException('Refresh token requerido.');
    }
    try {
      const accessToken = await this.cognito.refreshAccessToken(refreshToken);
      return new StandardResponse(
        true,
        'Token renovado.',
        { accessToken },
        HttpStatus.OK,
      );
    } catch (error: any) {
      const expired = ['NotAuthorizedException', 'TokenExpiredException'];
      if (expired.includes(error?.name)) {
        throw new UnauthorizedException(
          'La sesión ha expirado. Vuelve a iniciar sesión.',
        );
      }
      throw new BadRequestException('No se pudo renovar la sesión.');
    }
  }
}
