import { Router } from 'expo-router';
import { userPlanService } from './userPlan.service';
import { nutritionalInfoService } from './nutritionalInfo.service';
import { useSnackBar } from '@/components/common/CustomSnackBar';

/**
 * Verifica que el cliente tenga plan activo y ficha nutricional completa
 * antes de permitir el acceso a la pantalla de clases.
 * Redirige con snackbar si no cumple alguna condición.
 *
 * @returns true si puede continuar, false si fue redirigido
 */
export async function guardClassAccess(
  userId: string,
  router: Router,
): Promise<boolean> {
  const show = useSnackBar.getState().show;

  try {
    const plans = await userPlanService.getAll(userId);
    const activePlan = plans.find((p) => p.status === 'A');

    if (!activePlan) {
      show(
        '¡Ups! No tienes un plan activo. Activa o contrata uno y empieza a agendar tus clases. ¡Te esperamos!',
        'error',
      );
      router.replace('/(client)/dashboard');
      return false;
    }

    const nutritionalInfo = await nutritionalInfoService.getByUser(userId);
    if (!nutritionalInfo) {
      show(
        'Hemos detectado que no has llenado tu ficha nutricional. Llénala para poder disfrutar de la app.',
        'error',
      );
      router.replace('/(client)/nutritional-info');
      return false;
    }

    return true;
  } catch {
    return true; // En caso de error de red, dejamos pasar para no bloquear
  }
}
