import { User } from '../entities/user.entity';
import { isOtpEnabled } from './otp-challenge.util';
import { RegistrationSummary } from './registration-summary';

export function toRegistrationSummary(user: User): RegistrationSummary {
  return {
    userId: user.id,
    email: user.email,
    requiresVerification: isOtpEnabled(),
  };
}
