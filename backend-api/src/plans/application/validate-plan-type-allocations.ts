import { BadRequestException } from '@nestjs/common';
import { PlanAllocationInput } from '../domain/ports/plan.repository.port';

// El plan maestro (cupos compartidos, sin tipo específico) es un concepto
// aparte de tradicional/mix/aqua, no un híbrido: se guarda como una sola
// fila comodín (exerciseTypeId ausente). Bloquear la mezcla con cupos por
// tipo evita configuraciones ambiguas que el negocio no pidió.
export function assertValidTypeAllocations(
  allocations: PlanAllocationInput[],
): void {
  const hasWildcard = allocations.some((a) => !a.exerciseTypeId);
  if (hasWildcard && allocations.length > 1) {
    throw new BadRequestException(
      '¡Un plan de cupos compartidos (sin tipo específico) no puede combinarse con cupos por tipo! 😱',
    );
  }
}
