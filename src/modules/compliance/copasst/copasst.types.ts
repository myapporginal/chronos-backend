export enum CopasstScopeType {
  COMPANY = 'company',
  WORK_CENTERS = 'work_centers',
}

export enum CopasstElectionMode {
  MANAGED = 'managed',
  EXTERNAL = 'external',
}

export enum CopasstPeriodStatus {
  DRAFT = 'draft',
  CALL_OPEN = 'call_open',
  VOTING_OPEN = 'voting_open',
  SCRUTINY = 'scrutiny',
  FORMED = 'formed',
}

export enum CopasstRepresentation {
  EMPLOYER = 'employer',
  WORKERS = 'workers',
}

export enum CopasstSeatType {
  PRINCIPAL = 'principal',
  SUBSTITUTE = 'substitute',
}

export interface CopasstSeatRequirement {
  principalsPerRepresentation: number;
  substitutesPerRepresentation: number;
}

export function getCopasstSeatRequirement(
  headcount: number,
): CopasstSeatRequirement {
  if (!Number.isInteger(headcount) || headcount < 11) {
    throw new Error(
      'El COPASST del artículo 9 requiere al menos 11 trabajadores.',
    );
  }

  const seats =
    headcount < 50 ? 1 : headcount < 500 ? 2 : headcount < 1000 ? 3 : 4;
  return {
    principalsPerRepresentation: seats,
    substitutesPerRepresentation: seats,
  };
}

export function getNextCopasstStage(
  status: CopasstPeriodStatus,
  mode: CopasstElectionMode,
): CopasstPeriodStatus {
  const transitions: Partial<Record<CopasstPeriodStatus, CopasstPeriodStatus>> =
    {
      [CopasstPeriodStatus.DRAFT]: CopasstPeriodStatus.CALL_OPEN,
      [CopasstPeriodStatus.CALL_OPEN]:
        mode === CopasstElectionMode.MANAGED
          ? CopasstPeriodStatus.VOTING_OPEN
          : CopasstPeriodStatus.SCRUTINY,
      [CopasstPeriodStatus.VOTING_OPEN]: CopasstPeriodStatus.SCRUTINY,
      [CopasstPeriodStatus.SCRUTINY]: CopasstPeriodStatus.FORMED,
    };
  const next = transitions[status];
  if (!next) {
    throw new Error('El período COPASST no admite otra transición.');
  }
  return next;
}
