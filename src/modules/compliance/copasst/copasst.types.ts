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

export enum CopasstMeetingType {
  ORDINARY = 'ordinary',
  EXTRAORDINARY = 'extraordinary',
}

export enum CopasstMeetingStatus {
  SCHEDULED = 'scheduled',
  HELD = 'held',
  CANCELLED = 'cancelled',
}

export enum CopasstQuorumRule {
  FIRST_CALL = 'first_call',
  SECOND_CALL = 'second_call',
}

export enum CopasstCommitmentStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export interface CopasstQuorumEvaluation {
  valid: boolean;
  rule: CopasstQuorumRule;
  required: number;
}

export function generateMonthlyMeetingDates(
  firstMeetingAt: string,
  termEndsOn: string,
): string[] {
  const first = new Date(firstMeetingAt);
  const termEnd = new Date(`${termEndsOn}T23:59:59.999Z`);
  if (Number.isNaN(first.getTime()) || first > termEnd) {
    throw new Error(
      'La primera reunión debe estar dentro del período COPASST.',
    );
  }

  const preferredDay = first.getUTCDate();
  const dates: string[] = [];
  let monthOffset = 0;
  while (true) {
    const year =
      first.getUTCFullYear() +
      Math.floor((first.getUTCMonth() + monthOffset) / 12);
    const month = (first.getUTCMonth() + monthOffset) % 12;
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const candidate = new Date(first);
    candidate.setUTCFullYear(year, month, Math.min(preferredDay, lastDay));
    if (candidate > termEnd) break;
    dates.push(candidate.toISOString());
    monthOffset += 1;
  }
  return dates;
}

export function evaluateCopasstQuorum(
  principalSeats: number,
  attendees: number,
  minutesSinceScheduled: number,
): CopasstQuorumEvaluation {
  if (!Number.isInteger(principalSeats) || principalSeats < 1) {
    throw new Error('El número de integrantes principales debe ser positivo.');
  }
  if (
    !Number.isInteger(attendees) ||
    attendees < 0 ||
    attendees > principalSeats
  ) {
    throw new Error(
      'La asistencia no es válida para la composición del comité.',
    );
  }
  const firstCallRequired = Math.floor(principalSeats / 2) + 1;
  if (attendees >= firstCallRequired || minutesSinceScheduled < 30) {
    return {
      valid: attendees >= firstCallRequired,
      rule: CopasstQuorumRule.FIRST_CALL,
      required: firstCallRequired,
    };
  }
  return {
    valid: attendees > 0,
    rule: CopasstQuorumRule.SECOND_CALL,
    required: attendees > 0 ? attendees : 1,
  };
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
