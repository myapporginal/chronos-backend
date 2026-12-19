export enum EvidenceVigencyState {
  WITHOUT_EXPIRY = 'without_expiry',
  CURRENT = 'current',
  DUE_SOON = 'due_soon',
  OVERDUE = 'overdue',
}

export enum EvidenceDeadlineKind {
  EXPIRATION = 'expiration',
  REVIEW = 'review',
}

export interface EvidenceVigencyInput {
  validUntil: string | null;
  reviewDueOn: string | null;
  warningDays: number;
}

export interface EvidenceVigencyConfiguration extends EvidenceVigencyInput {
  validFrom: string | null;
  source: string | null;
}

export interface EvidenceVigencyResult {
  state: EvidenceVigencyState;
  kind: EvidenceDeadlineKind | null;
  dueOn: string | null;
  daysRemaining: number | null;
}

export interface EvidenceVigencyValidationError {
  field: string;
  message: string;
}

export interface EvidenceVigencySummary {
  overdueCount: number;
  dueSoonCount: number;
  withoutExpiryCount: number;
  nearestDueOn: string | null;
}

export interface LinkedEvidenceVigency extends EvidenceVigencyInput {
  documentId: string;
}

const DAY_MILLISECONDS = 86_400_000;

export function evaluateEvidenceVigency(
  input: EvidenceVigencyInput,
  today: string,
): EvidenceVigencyResult {
  const dueOn =
    input.validUntil !== null ? input.validUntil : input.reviewDueOn;
  if (!dueOn) {
    return {
      state: EvidenceVigencyState.WITHOUT_EXPIRY,
      kind: null,
      dueOn: null,
      daysRemaining: null,
    };
  }

  const daysRemaining = daysBetween(today, dueOn);
  return {
    state: resolveState(daysRemaining, input.warningDays),
    kind: input.validUntil
      ? EvidenceDeadlineKind.EXPIRATION
      : EvidenceDeadlineKind.REVIEW,
    dueOn,
    daysRemaining,
  };
}

export function validateEvidenceVigency(
  input: EvidenceVigencyConfiguration,
): EvidenceVigencyValidationError[] {
  return [
    deadlineSourceError(input),
    singleDeadlineError(input),
    validPeriodError(input),
  ].filter((error): error is EvidenceVigencyValidationError => error !== null);
}

function deadlineSourceError(
  input: EvidenceVigencyConfiguration,
): EvidenceVigencyValidationError | null {
  if (!(input.validUntil || input.reviewDueOn) || input.source?.trim())
    return null;
  return {
    field: 'validity_source',
    message: 'Indica la fuente que define esta fecha.',
  };
}

function singleDeadlineError(
  input: EvidenceVigencyConfiguration,
): EvidenceVigencyValidationError | null {
  if (!input.validUntil || !input.reviewDueOn) return null;
  return {
    field: 'review_due_on',
    message:
      'Usa una fecha de vencimiento o un recordatorio de revisión, no ambos.',
  };
}

function validPeriodError(
  input: EvidenceVigencyConfiguration,
): EvidenceVigencyValidationError | null {
  if (
    !input.validFrom ||
    !input.validUntil ||
    input.validUntil >= input.validFrom
  )
    return null;
  return {
    field: 'valid_until',
    message: 'El vencimiento no puede ser anterior al inicio de vigencia.',
  };
}

export function summarizeEvidenceVigencies(
  items: readonly LinkedEvidenceVigency[],
  today: string,
): EvidenceVigencySummary {
  const unique = new Map(items.map((item) => [item.documentId, item]));
  const results = [...unique.values()].map((item) =>
    evaluateEvidenceVigency(item, today),
  );
  const dueDates = results
    .map(({ dueOn }) => dueOn)
    .filter((dueOn): dueOn is string => Boolean(dueOn))
    .sort();
  return {
    overdueCount: results.filter(
      ({ state }) => state === EvidenceVigencyState.OVERDUE,
    ).length,
    dueSoonCount: results.filter(
      ({ state }) => state === EvidenceVigencyState.DUE_SOON,
    ).length,
    withoutExpiryCount: results.filter(
      ({ state }) => state === EvidenceVigencyState.WITHOUT_EXPIRY,
    ).length,
    nearestDueOn: dueDates.length > 0 ? dueDates[0] : null,
  };
}

function daysBetween(start: string, end: string): number {
  return Math.round(
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) /
      DAY_MILLISECONDS,
  );
}

function resolveState(
  daysRemaining: number,
  warningDays: number,
): EvidenceVigencyState {
  if (daysRemaining < 0) return EvidenceVigencyState.OVERDUE;
  if (daysRemaining > 0 && daysRemaining <= warningDays) {
    return EvidenceVigencyState.DUE_SOON;
  }
  return EvidenceVigencyState.CURRENT;
}
