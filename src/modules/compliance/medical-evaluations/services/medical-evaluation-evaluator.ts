import { MedicalAptitude } from '../types/medical-evaluation.types';

export enum MedicalEvaluationDueStatus {
  CURRENT = 'current',
  DUE_SOON = 'due_soon',
  OVERDUE = 'overdue',
  WITHOUT_NEXT_DATE = 'without_next_date',
  WITHOUT_EVALUATION = 'without_evaluation',
}

export interface MedicalEvaluationForEvaluation {
  id: string;
  employeeId: string;
  evaluationDate: string;
  nextEvaluationDate: string | null;
  aptitude: MedicalAptitude;
}

const DAY_IN_MS = 24 * 60 * 60 * 1000;

export function evaluateMedicalSurveillance<
  T extends MedicalEvaluationForEvaluation,
>(activeEmployeeIds: string[], evaluations: T[], now = new Date()) {
  const latestByEmployee = new Map<string, T>();
  const activeEmployeeSet = new Set(activeEmployeeIds);

  for (const evaluation of evaluations) {
    if (!activeEmployeeSet.has(evaluation.employeeId)) continue;
    const current = latestByEmployee.get(evaluation.employeeId);
    if (!current || evaluation.evaluationDate > current.evaluationDate) {
      latestByEmployee.set(evaluation.employeeId, evaluation);
    }
  }

  const statusByEmployee = new Map<string, MedicalEvaluationDueStatus>();
  const summary = {
    active_worker_count: activeEmployeeIds.length,
    evaluated_worker_count: latestByEmployee.size,
    current_count: 0,
    due_soon_count: 0,
    overdue_count: 0,
    without_next_date_count: 0,
    without_evaluation_count: 0,
    follow_up_count: 0,
  };
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );

  for (const employeeId of activeEmployeeIds) {
    const evaluation = latestByEmployee.get(employeeId);
    if (!evaluation) {
      statusByEmployee.set(
        employeeId,
        MedicalEvaluationDueStatus.WITHOUT_EVALUATION,
      );
      summary.without_evaluation_count += 1;
      continue;
    }
    if (evaluation.aptitude !== MedicalAptitude.FIT)
      summary.follow_up_count += 1;
    if (!evaluation.nextEvaluationDate) {
      statusByEmployee.set(
        employeeId,
        MedicalEvaluationDueStatus.WITHOUT_NEXT_DATE,
      );
      summary.without_next_date_count += 1;
      continue;
    }

    const dueAt = Date.parse(`${evaluation.nextEvaluationDate}T00:00:00.000Z`);
    const remainingDays = Math.floor((dueAt - today) / DAY_IN_MS);
    if (remainingDays < 0) {
      statusByEmployee.set(employeeId, MedicalEvaluationDueStatus.OVERDUE);
      summary.overdue_count += 1;
    } else if (remainingDays <= 30) {
      statusByEmployee.set(employeeId, MedicalEvaluationDueStatus.DUE_SOON);
      summary.due_soon_count += 1;
    } else {
      statusByEmployee.set(employeeId, MedicalEvaluationDueStatus.CURRENT);
      summary.current_count += 1;
    }
  }

  return { summary, latestByEmployee, statusByEmployee };
}
