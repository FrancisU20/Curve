/**
 * El frontend histórico manda userNutritionalData como JSON serializado
 * (string); la columna ahora es jsonb y espera un objeto. Acepta ambas
 * formas para no depender de que el frontend cambie a la vez.
 */
export function parseNutritionalData(
  value: string | Record<string, unknown>,
): Record<string, unknown> {
  return typeof value === 'string' ? JSON.parse(value) : value;
}
