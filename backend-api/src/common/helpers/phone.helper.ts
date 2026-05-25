/**
 * Converts any Ecuador phone format to E.164 (+593XXXXXXXXX).
 * Used when sending to Cognito / SNS APIs.
 */
export function toE164Ecuador(phone: string): string {
  const value = phone.trim().replace(/\s/g, '');
  if (value.startsWith('+')) return value;
  if (value.startsWith('0')) return `+593${value.slice(1)}`;
  if (value.startsWith('593')) return `+${value}`;
  return value;
}

/**
 * Converts E.164 or +593 format to local Ecuador format (0XXXXXXXXX).
 * Used for DB storage.
 */
export function toLocalEcuador(phone: string): string {
  const value = phone.trim().replace(/\s/g, '');
  if (value.startsWith('+593')) return `0${value.slice(4)}`;
  if (value.startsWith('593')) return `0${value.slice(3)}`;
  return value;
}
