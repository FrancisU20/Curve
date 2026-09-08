// Código de llamada por defecto de esta instancia (Ecuador, 593). Sigue el
// mismo patrón que AWS_REGION: configurable por entorno, no cableado dentro
// de la lógica que lo usa. Las rutas públicas de auth (registro, login,
// recuperación) todavía no tienen contexto de tenant resuelto, así que
// hoy usan este valor único; cuando exista ese contexto, debe pasarse el
// código de llamada real del tenant en su lugar.
export const DEFAULT_PHONE_CALLING_CODE =
  process.env.DEFAULT_PHONE_CALLING_CODE ?? '593';
