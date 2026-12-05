import { TrainingStatus } from '../types/training.types';

interface TrainingProgramItem {
  scheduledAt: Date;
  status: TrainingStatus;
  participantIds: string[];
  riskIds: string[];
}

export function evaluateTrainingProgram(
  applicableArticle: number,
  year: number,
  activeWorkerIds: string[],
  priorityRiskIds: string[],
  trainings: TrainingProgramItem[],
) {
  const activities = trainings.filter(
    (item) =>
      item.status !== TrainingStatus.CANCELLED &&
      item.scheduledAt.getFullYear() === year,
  );
  const coveredWorkers = new Set(
    activities.flatMap((item) => item.participantIds),
  );
  const coveredRisks = new Set(activities.flatMap((item) => item.riskIds));
  const requiresAllLevels = applicableArticle === 9;
  const missingWorkerIds = requiresAllLevels
    ? activeWorkerIds.filter((id) => !coveredWorkers.has(id))
    : [];
  const missingPriorityRiskIds = priorityRiskIds.filter(
    (id) => !coveredRisks.has(id),
  );
  return {
    status:
      activities.length > 0 &&
      missingWorkerIds.length === 0 &&
      missingPriorityRiskIds.length === 0
        ? ('ready_for_review' as const)
        : ('in_preparation' as const),
    activityCount: activities.length,
    missingWorkerIds,
    missingPriorityRiskIds,
    requiresAllLevels,
  };
}
