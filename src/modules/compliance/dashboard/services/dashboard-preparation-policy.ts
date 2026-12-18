import { StandardPreparationStatus } from '../../cycles/types/compliance-cycle.types';

export type Preparation = StandardPreparationStatus;

export function statusFromFacts(
  hasStarted: boolean,
  isReady: boolean,
): Preparation {
  if (isReady) return StandardPreparationStatus.READY_FOR_REVIEW;
  return hasStarted
    ? StandardPreparationStatus.IN_PROGRESS
    : StandardPreparationStatus.NOT_STARTED;
}

export function preparationFromValue(value: string): Preparation {
  if (value === String(StandardPreparationStatus.READY_FOR_REVIEW)) {
    return StandardPreparationStatus.READY_FOR_REVIEW;
  }
  if (value === String(StandardPreparationStatus.IN_PROGRESS)) {
    return StandardPreparationStatus.IN_PROGRESS;
  }
  return StandardPreparationStatus.NOT_STARTED;
}

export function responsiblePreparation(input: {
  hasProfile: boolean;
  completionPercentage: number;
  status: string;
}): Preparation {
  return statusFromFacts(
    input.hasProfile || input.completionPercentage > 0,
    input.status === 'ready_for_review',
  );
}

export function payrollPreparation(statuses: readonly string[]): Preparation {
  return statusFromFacts(
    statuses.some((status) => status !== 'missing'),
    statuses.length > 0 &&
      statuses.every((status) => status === 'evidence_registered'),
  );
}

export function medicalEvaluationPreparation(summary: {
  activeWorkerCount: number;
  evaluatedWorkerCount: number;
  overdueCount: number;
}): Preparation {
  const isReady =
    summary.activeWorkerCount > 0 &&
    summary.evaluatedWorkerCount === summary.activeWorkerCount &&
    summary.overdueCount === 0;
  return statusFromFacts(summary.evaluatedWorkerCount > 0, isReady);
}

export function medicalRestrictionPreparation(
  summary: { total: number; pending: number; overdue: number },
  evaluatedWorkerCount: number,
): Preparation {
  const isReady =
    summary.overdue === 0 &&
    summary.pending === 0 &&
    (summary.total > 0 || evaluatedWorkerCount > 0);
  return statusFromFacts(summary.total > 0, isReady);
}

export function riskPreparation(
  riskCount: number,
  controlCount: number,
): Preparation {
  return statusFromFacts(riskCount > 0, riskCount > 0 && controlCount > 0);
}

export function workflowPreparation(
  itemCount: number,
  nextAction: string,
  readyAction: string,
): Preparation {
  return statusFromFacts(itemCount > 0, String(nextAction) === readyAction);
}

interface CommitteePeriod {
  status: string;
  meetings: ReadonlyArray<{ status: string; minutes: readonly unknown[] }>;
  trainings: readonly unknown[];
  reports: readonly unknown[];
}

export function committeePreparation(
  periods: readonly CommitteePeriod[],
): Preparation {
  const formed = periods.filter(({ status }) => status === 'formed');
  const isReady =
    formed.length > 0 &&
    formed.every(
      ({ meetings, trainings, reports }) =>
        meetings.some(
          ({ status, minutes }) => status === 'held' && minutes.length > 0,
        ) &&
        trainings.length > 0 &&
        reports.length > 0,
    );
  return statusFromFacts(periods.length > 0, isReady);
}

export function reportPreparation(input: {
  hasLegalCalendar: boolean;
  scheduleCount: number;
  events: ReadonlyArray<{ reportDueOn: string | null; reportCount: number }>;
}): Preparation {
  const isReady =
    input.hasLegalCalendar &&
    input.scheduleCount > 0 &&
    input.events.every(
      ({ reportDueOn, reportCount }) => reportDueOn === null || reportCount > 0,
    );
  return statusFromFacts(
    input.hasLegalCalendar || input.events.length > 0,
    isReady,
  );
}

export function investigationPreparation(input: {
  hasLegalCalendar: boolean;
  investigationStatuses: ReadonlyArray<string | null>;
}): Preparation {
  const isReady =
    input.hasLegalCalendar &&
    input.investigationStatuses.every((status) => status === 'closed');
  return statusFromFacts(
    input.investigationStatuses.some((status) => status !== null),
    isReady,
  );
}
