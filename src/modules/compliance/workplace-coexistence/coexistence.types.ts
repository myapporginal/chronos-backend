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

export enum CoexistenceMeetingType {
  ORDINARY = 'ordinary',
  EXTRAORDINARY = 'extraordinary',
}

export enum CoexistenceMeetingStatus {
  SCHEDULED = 'scheduled',
  HELD = 'held',
  CANCELLED = 'cancelled',
}

export enum CoexistenceCommitmentStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum CoexistenceMinuteCategory {
  ADMINISTRATION = 'administration',
  TRAINING = 'training',
  AGGREGATE_REPORT = 'aggregate_report',
  INSTITUTIONAL_RECOMMENDATIONS = 'institutional_recommendations',
  COMMITMENT_FOLLOW_UP = 'commitment_follow_up',
  CONFIDENTIAL_ACTIVATION = 'confidential_activation',
}

export enum CoexistenceReportCadence {
  QUARTERLY = 'quarterly',
  ANNUAL = 'annual',
}

export interface CoexistenceQuorumEvaluation {
  required: number;
  present: number;
  met: boolean;
}

export function generateCoexistenceMeetingDates(
  firstMeetingOn: string,
  termEndsOn: string,
): string[] {
  const first = new Date(`${firstMeetingOn}T12:00:00.000Z`);
  const termEnd = new Date(`${termEndsOn}T23:59:59.999Z`);
  if (Number.isNaN(first.getTime()) || first > termEnd) {
    throw new Error(
      'La primera reunión debe estar dentro del período del comité.',
    );
  }
  const preferredDay = first.getUTCDate();
  const dates: string[] = [];
  let monthOffset = 0;
  while (true) {
    const absoluteMonth = first.getUTCMonth() + monthOffset;
    const year = first.getUTCFullYear() + Math.floor(absoluteMonth / 12);
    const month = ((absoluteMonth % 12) + 12) % 12;
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const candidate = new Date(
      Date.UTC(year, month, Math.min(preferredDay, lastDay), 12),
    );
    if (candidate > termEnd) break;
    dates.push(candidate.toISOString().slice(0, 10));
    monthOffset += 1;
  }
  return dates;
}

export function evaluateCoexistenceQuorum(
  principalSeats: number,
  present: number,
): CoexistenceQuorumEvaluation {
  if (!Number.isInteger(principalSeats) || principalSeats < 1) {
    throw new Error(
      'El comité debe tener integrantes principales para calcular el cuórum.',
    );
  }
  if (!Number.isInteger(present) || present < 0 || present > principalSeats) {
    throw new Error(
      'La asistencia efectiva no puede superar los puestos principales.',
    );
  }
  const required = Math.floor(principalSeats / 2) + 1;
  return { required, present, met: present >= required };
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
