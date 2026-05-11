export function handleUniqueConstraintError(error: any): string {
  if (error.code === '23505' && error.detail) {
    // Extraer el campo único del mensaje de error
    const matches = error.detail.match(/\((.*?)\)=/);
    if (matches && matches[1]) {
      const field = matches[1];

      // Mapeo de campos a mensajes personalizados
      const errorMessages: Record<string, string> = {
        email:
          'El correo electrónico ingresado ya está registrado. Por favor, utiliza otro. 😅',
        phone:
          'El número de teléfono ingresado ya está registrado. Por favor, utiliza otro. 😅',
        dni_number:
          'El número de cédula ingresado ya está registrado. Por favor, utiliza otro. 😅',
      };

      // Retornar el mensaje correspondiente al campo o un mensaje predeterminado
      return (
        errorMessages[field] ||
        'Ya existe un registro con el valor ingresado en un campo único. Por favor, verifica e ingresa uno diferente. 😅'
      );
    }
  } else if (error.code === '23503' && error.detail) {
    const matches = error.detail.match(/\((.*?)\)=/);
    if (matches && matches[1]) {
      const field = matches[1];

      const errorMessages: Record<string, string> = {
        schedule_id:
          'El identificador del horario proporcionado ya existe o no es válido. Por favor, verifica e ingresa uno diferente. 😅',
      };

      return (
        errorMessages[field] ||
        'El valor ingresado no es válido. Por favor, verifica e ingresa uno diferente. 😅'
      );
    }

    // Retorno genérico si no se encuentra un campo específico
    return '¡Ups! Algo salió mal de nuestro lado. Inténtalo nuevamente. 😓';
  }

  return '¡Ups! Algo salió mal de nuestro lado. Inténtalo nuevamente. 😓';
}
