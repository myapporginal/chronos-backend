export type ArlEvidenceStatus = 'pending' | 'registered';
export type MatrixReviewStatus =
  | 'not_started'
  | 'current'
  | 'due_soon'
  | 'overdue'
  | 'revision_in_progress'
  | 'change_reported';

interface MatrixReviewContext {
  currentVersion: number;
  latestApprovedVersion: number | null;
  latestApprovedAt: Date | null;
  openTriggerCount: number;
  today?: Date;
}

export function getArlEvidenceStatus(
  currentVersion: number,
  evidenceVersions: number[],
): ArlEvidenceStatus {
  return evidenceVersions.includes(currentVersion) ? 'registered' : 'pending';
}

export function evaluateMatrixReview(context: MatrixReviewContext): {
  status: MatrixReviewStatus;
  nextReviewDate: string | null;
} {
  const nextReviewDate = context.latestApprovedAt
    ? addOneYear(context.latestApprovedAt)
    : null;
  if (context.openTriggerCount > 0) {
    return { status: 'change_reported', nextReviewDate };
  }
  if (!context.latestApprovedAt || context.latestApprovedVersion === null) {
    return { status: 'not_started', nextReviewDate: null };
  }
  if (context.currentVersion > context.latestApprovedVersion) {
    return { status: 'revision_in_progress', nextReviewDate };
  }

  const today = startOfUtcDay(context.today ?? new Date());
  const dueDate = new Date(`${nextReviewDate!}T00:00:00.000Z`);
  const daysUntilDue = Math.ceil(
    (dueDate.getTime() - today.getTime()) / 86_400_000,
  );
  if (daysUntilDue < 0) return { status: 'overdue', nextReviewDate };
  if (daysUntilDue <= 30) return { status: 'due_soon', nextReviewDate };
  return { status: 'current', nextReviewDate };
}

function addOneYear(date: Date): string {
  const next = startOfUtcDay(date);
  next.setUTCFullYear(next.getUTCFullYear() + 1);
  return next.toISOString().slice(0, 10);
}

function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}
