export interface PlanActivityEvaluationInput {
  id: string;
  status: string;
  dueDate: string;
}

export function evaluateAnnualPlan(
  activities: PlanActivityEvaluationInput[],
  now = new Date(),
) {
  const active = activities.filter(
    (activity) => activity.status !== 'cancelled',
  );
  const completed = active.filter(
    (activity) => activity.status === 'completed',
  );
  const today = now.toISOString().slice(0, 10);
  const overdueActivityIds = active
    .filter(
      (activity) => activity.status !== 'completed' && activity.dueDate < today,
    )
    .map((activity) => activity.id);

  return {
    activityCount: activities.length,
    activeActivityCount: active.length,
    completedCount: completed.length,
    overdueCount: overdueActivityIds.length,
    completionPercentage:
      active.length === 0
        ? 0
        : Math.round((completed.length / active.length) * 100),
    overdueActivityIds,
  };
}
