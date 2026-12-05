export enum CoexistenceScopeType {
  CENTRAL = 'central',
  WORK_CENTER = 'work_center',
}

export enum CoexistenceElectionMode {
  MANAGED = 'managed',
  EXTERNAL = 'external',
}

export enum CoexistencePeriodStatus {
  DRAFT = 'draft',
  CALL_OPEN = 'call_open',
  VOTING_OPEN = 'voting_open',
  SCRUTINY = 'scrutiny',
  FORMED = 'formed',
}

export enum CoexistenceRepresentation {
  EMPLOYER = 'employer',
  WORKERS = 'workers',
}

export enum CoexistenceSeatType {
  PRINCIPAL = 'principal',
  SUBSTITUTE = 'substitute',
}

export type CoexistenceSeatRequirement =
  | {
      kind: 'defined';
      principalsPerRepresentation: number;
      substitutesPerRepresentation: number;
    }
  | {
      kind: 'manual';
      principalsPerRepresentation: null;
      substitutesPerRepresentation: null;
    };

export function getCoexistenceSeatRequirement(
  headcount: number,
): CoexistenceSeatRequirement {
  if (!Number.isInteger(headcount) || headcount < 1 || headcount > 50) {
    throw new Error(
      'El alcance debe tener entre 1 y 50 trabajadores para este ciclo del artículo 9.',
    );
  }
  if (headcount === 5 || headcount === 20) {
    return {
      kind: 'manual',
      principalsPerRepresentation: null,
      substitutesPerRepresentation: null,
    };
  }
  if (headcount < 5) {
    return {
      kind: 'defined',
      principalsPerRepresentation: 1,
      substitutesPerRepresentation: 0,
    };
  }
  if (headcount < 20) {
    return {
      kind: 'defined',
      principalsPerRepresentation: 1,
      substitutesPerRepresentation: 1,
    };
  }
  return {
    kind: 'defined',
    principalsPerRepresentation: 2,
    substitutesPerRepresentation: 2,
  };
}

export function getNextCoexistenceStage(
  status: CoexistencePeriodStatus,
  mode: CoexistenceElectionMode,
): CoexistencePeriodStatus {
  const transitions: Partial<
    Record<CoexistencePeriodStatus, CoexistencePeriodStatus>
  > = {
    [CoexistencePeriodStatus.DRAFT]: CoexistencePeriodStatus.CALL_OPEN,
    [CoexistencePeriodStatus.CALL_OPEN]:
      mode === CoexistenceElectionMode.MANAGED
        ? CoexistencePeriodStatus.VOTING_OPEN
        : CoexistencePeriodStatus.SCRUTINY,
    [CoexistencePeriodStatus.VOTING_OPEN]: CoexistencePeriodStatus.SCRUTINY,
    [CoexistencePeriodStatus.SCRUTINY]: CoexistencePeriodStatus.FORMED,
  };
  const next = transitions[status];
  if (!next) {
    throw new Error(
      'El período del Comité de Convivencia no admite otra transición.',
    );
  }
  return next;
}
