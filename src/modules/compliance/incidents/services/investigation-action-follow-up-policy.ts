import { ControlStatus } from '@modules/risk-management/common/utils/enums';
import { PlanActivityStatus } from '../../annual-plan/types/annual-plan.types';
import {
  InvestigationActionEffectiveness,
  InvestigationActionStatus,
} from '../types/work-event.types';

interface FollowUpInput {
  currentStatus: InvestigationActionStatus;
  nextStatus: InvestigationActionStatus;
  followedOn: string;
  lastFollowedOn?: string | null;
  today: string;
  note: string;
  effectiveness: InvestigationActionEffectiveness | null;
}

export interface InvestigationActionFollowUpIssue {
  field: 'followed_on' | 'note' | 'effectiveness';
  message: string;
}

export function evaluateInvestigationActionFollowUp(input: FollowUpInput): {
  issues: InvestigationActionFollowUpIssue[];
} {
  const issues: InvestigationActionFollowUpIssue[] = [];
  if (input.followedOn > input.today) {
    issues.push({
      field: 'followed_on',
      message: 'La fecha del seguimiento no puede estar en el futuro.',
    });
  }
  if (input.lastFollowedOn && input.followedOn < input.lastFollowedOn) {
    issues.push({
      field: 'followed_on',
      message: 'La fecha no puede ser anterior al último seguimiento.',
    });
  }
  if (!input.note.trim()) {
    issues.push({
      field: 'note',
      message: 'Describe el avance o resultado verificado.',
    });
  }
  if (
    input.nextStatus === InvestigationActionStatus.COMPLETED &&
    !input.effectiveness
  ) {
    issues.push({
      field: 'effectiveness',
      message: 'Evalúa la eficacia al completar la medida.',
    });
  }
  if (
    input.nextStatus !== InvestigationActionStatus.COMPLETED &&
    input.effectiveness
  ) {
    issues.push({
      field: 'effectiveness',
      message: 'La eficacia se evalúa cuando la medida está completada.',
    });
  }
  return { issues };
}

export function projectInvestigationActionStatus(
  status: InvestigationActionStatus,
): { controlStatus: ControlStatus; planStatus: PlanActivityStatus } {
  if (status === InvestigationActionStatus.COMPLETED) {
    return {
      controlStatus: ControlStatus.COMPLETED,
      planStatus: PlanActivityStatus.COMPLETED,
    };
  }
  if (status === InvestigationActionStatus.IN_PROGRESS) {
    return {
      controlStatus: ControlStatus.IN_PROGRESS,
      planStatus: PlanActivityStatus.IN_PROGRESS,
    };
  }
  return {
    controlStatus: ControlStatus.PENDING,
    planStatus: PlanActivityStatus.PLANNED,
  };
}
