import { DEFAULT_PHONE_CALLING_CODE } from 'src/common/config/phone.config';

/**
 * Convierte cualquier formato de teléfono a E.164 (+<callingCode>XXXXXXXXX).
 * Used when sending to Cognito / SNS APIs.
 */
export function toE164(
  phone: string,
  callingCode: string = DEFAULT_PHONE_CALLING_CODE,
): string {
  const value = phone.trim().replace(/\s/g, '');
  if (value.startsWith('+')) return value;
  if (value.startsWith('0')) return `+${callingCode}${value.slice(1)}`;
  if (value.startsWith(callingCode)) return `+${value}`;
  return value;
}

/**
 * Convierte E.164 o formato con código de llamada a formato local
 * (0XXXXXXXXX). Used for DB storage.
 */
export function toLocalPhone(
  phone: string,
  callingCode: string = DEFAULT_PHONE_CALLING_CODE,
): string {
  const value = phone.trim().replace(/\s/g, '');
  if (value.startsWith(`+${callingCode}`)) {
    return `0${value.slice(callingCode.length + 1)}`;
  }
  if (value.startsWith(callingCode))
    return `0${value.slice(callingCode.length)}`;
  return value;
}
