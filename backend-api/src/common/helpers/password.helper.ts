import { randomInt } from 'crypto';

// Sin caracteres ambiguos (I/O/0/1) — el admin suele tener que leerla o
// transcribirla a mano para comunicarla a la clienta.
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%&*?';

function pick(charset: string): string {
  return charset[randomInt(charset.length)];
}

/**
 * Contraseña temporal aleatoria por evento (reemplaza el literal fijo
 * 'Curve1234#' que antes era compartido e idéntico para cualquier reseteo,
 * de cualquier usuario, de cualquier tenant). Cumple la política de Cognito:
 * mínimo 8 caracteres, mayúscula, minúscula, número y símbolo.
 */
export function generateTemporaryPassword(length = 12): string {
  const required = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SYMBOLS)];
  const all = UPPER + LOWER + DIGITS + SYMBOLS;
  const rest = Array.from(
    { length: Math.max(length - required.length, 0) },
    () => pick(all),
  );
  const chars = [...required, ...rest];

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}
