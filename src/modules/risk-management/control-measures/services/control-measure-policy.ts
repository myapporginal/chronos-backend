import { InterventionLevel } from '../../common/utils/enums';

type MeasureStatus = 'pending' | 'in_progress' | 'completed' | 'delayed';

interface MeasureEvaluationInput {
  status: MeasureStatus;
  dueDate: string;
  hasEvidence: boolean;
  today?: Date;
}

interface RiskCoverageInput {
  id: string;
  level: InterventionLevel;
  measureCount: number;
}

export function requiresPriorityMeasure(level: InterventionLevel): boolean {
  return [InterventionLevel.I, InterventionLevel.II].includes(level);
}

export function evaluateControlMeasure(input: MeasureEvaluationInput): {
  isOverdue: boolean;
  canComplete: boolean;
} {
  const today = (input.today ?? new Date()).toISOString().slice(0, 10);
  return {
    isOverdue: input.status !== 'completed' && input.dueDate < today,
    canComplete: input.status !== 'completed' && input.hasEvidence,
  };
}

export function summarizeRiskCoverage(risks: RiskCoverageInput[]): {
  priorityRiskCount: number;
  uncoveredPriorityRiskCount: number;
} {
  const priorityRisks = risks.filter((risk) =>
    requiresPriorityMeasure(risk.level),
  );
  return {
    priorityRiskCount: priorityRisks.length,
    uncoveredPriorityRiskCount: priorityRisks.filter(
      (risk) => risk.measureCount === 0,
    ).length,
  };
}
