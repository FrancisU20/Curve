// Matches Cognito password policy: min 8 chars, uppercase, lowercase, digit, special char
export const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()\-_=+[\]{};:'",.<>/?\\|`~]).{8,}$/;

export const PASSWORD_HINT =
  'Mínimo 8 caracteres, una mayúscula, una minúscula, un número y un símbolo (ej. !@#$%)';

export function validatePassword(password: string | undefined): string {
  if (!password?.trim()) return 'La contraseña es requerida';
  if (!PASSWORD_RE.test(password)) return PASSWORD_HINT;
  return '';
}
