export function getPlanUpdateMessage(status?: string): string {
  const messages: { [key: string]: string } = {
    A: '¡Tu plan ahora está activo! 🎉💪 ¡Disfruta de tus beneficios! 🚀',
    C: '¡Felicidades! 🎯 Has completado tu plan. ¡Vamos por más logros! 🏆',
    E: 'Oops, tu plan ha expirado. 😔 Renueva para seguir disfrutando de la app. 🔄✨',
    I: 'Tu plan está pendiente de activación. 🔒 El administrador lo activará pronto. ¡Gracias por tu paciencia! 😊',
  };

  const defaultMessage = '¡Plan del usuario actualizado con éxito! 🎉';

  return status ? messages[status] || defaultMessage : defaultMessage;
}
