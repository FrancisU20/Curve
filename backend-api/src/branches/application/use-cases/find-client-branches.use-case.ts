import { Inject, Injectable } from '@nestjs/common';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import {
  BRANCH_REPOSITORY,
  BranchRepositoryPort,
} from '../../domain/ports/branch.repository.port';

export interface ClientExerciseTypeSummary {
  id: string;
  code: string;
  name: string;
  color: string | null;
  hasUpcomingClasses: boolean;
}

export interface ClientBranchSummary {
  id: string;
  name: string;
  color: string | null;
  exerciseTypes: ClientExerciseTypeSummary[];
}

// Proyección de solo lectura para el selector de sucursal/tipo de la app
// cliente: por sucursal activa del tenant, sus tipos de ejercicio activos y
// si cada uno tiene alguna Class futura con cupo ("reservable" vs.
// "Próximamente" — la carga de Class sigue siendo manual, así que una
// sucursal/tipo recién activado puede no tener nada agendable todavía).
@Injectable()
export class FindClientBranchesUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY)
    private readonly branchRepository: BranchRepositoryPort,
  ) {}

  async execute(
    tenantId: string,
  ): Promise<StandardResponse<ClientBranchSummary[]>> {
    const branches = await this.branchRepository.findAll(tenantId);
    const branchIds = branches.map((branch) => branch.id);

    const [branchExerciseTypes, availability] = await Promise.all([
      this.branchRepository.findActiveExerciseTypesForBranches(branchIds),
      this.branchRepository.findUpcomingAvailability(branchIds),
    ]);

    const availableSet = new Set(
      availability.map((a) => `${a.branchId}:${a.exerciseTypeId}`),
    );

    const summaries: ClientBranchSummary[] = branches.map((branch) => ({
      id: branch.id,
      name: branch.name,
      color: branch.color,
      exerciseTypes: branchExerciseTypes
        .filter((bet) => bet.branch.id === branch.id)
        .map((bet) => ({
          id: bet.exerciseType.id,
          code: bet.exerciseType.code,
          name: bet.exerciseType.name,
          color: bet.exerciseType.color,
          hasUpcomingClasses: availableSet.has(
            `${branch.id}:${bet.exerciseType.id}`,
          ),
        })),
    }));

    return new StandardResponse<ClientBranchSummary[]>(
      true,
      'Sucursales disponibles para la clienta.',
      summaries,
      200,
    );
  }
}
