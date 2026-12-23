import { CognitoService } from 'src/cognito/cognito.service';
import { User } from '../entities/user.entity';
import { isOtpEnabled } from './otp-challenge.util';

// El registro público nunca permite elegir rol (CreateUserDto no lo
// expone); el rol real de la clienta vive en user_tenant_roles, no en
// Cognito, así que este atributo siempre es 'client' en este flujo.
export async function registerClientIdentity(
  cognito: CognitoService,
  user: User,
  password: string,
): Promise<void> {
  const { email, dniNumber, phone } = user;

  if (isOtpEnabled()) {
    return cognito.signUp(email, password, 'client', dniNumber, phone);
  }

  return cognito.adminCreateConfirmedUser(
    email,
    password,
    'client',
    dniNumber,
    phone,
  );
}
