import { UnauthorizedException } from '@nestjs/common';
import { LoginUserUseCase } from './login-user.use-case';
import { UserRepositoryPort } from '../../domain/ports/user.repository.port';
import { CognitoService } from 'src/cognito/cognito.service';
import { TenantContextService } from 'src/auth/tenant-context.service';

describe('LoginUserUseCase', () => {
  it('execute_UnregisteredEmail_KeepsNotFoundMessage', async () => {
    const repository: Partial<jest.Mocked<UserRepositoryPort>> = {
      findByEmail: jest.fn().mockResolvedValue(null),
    };
    const useCase = new LoginUserUseCase(
      repository as UserRepositoryPort,
      {} as CognitoService,
      {} as TenantContextService,
    );

    const login = useCase.execute('typo@test.dev', 'secret');

    await expect(login).rejects.toThrow(UnauthorizedException);
    await expect(login).rejects.toThrow(
      '¡Oops! 🤷‍♀️ No encontramos tu registro en Curve Pilates.',
    );
  });
});
