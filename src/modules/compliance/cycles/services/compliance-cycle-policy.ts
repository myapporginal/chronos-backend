import { ValidationException } from '@common/exceptions/validation.exception';
import {
  ApplicabilitySnapshot,
  AssessmentUpdate,
  StandardSelfAssessmentStatus,
} from '../types/compliance-cycle.types';

export interface CycleWindow {
  startDate: string;
  endDate: string;
}

export function resolveCycleWindow(
  year: number,
  companyCreatedAt: Date,
): CycleWindow {
  const companyStartDate = dateInColombia(companyCreatedAt);
  const companyStartYear = Number(companyStartDate.slice(0, 4));

  return {
    startDate: companyStartYear === year ? companyStartDate : `${year}-01-01`,
    endDate: `${year}-12-31`,
  };
}

export function dateInColombia(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function hasApplicabilityChanged(
  current: ApplicabilitySnapshot,
  next: ApplicabilitySnapshot,
): boolean {
  return (
    current.employeeCount !== next.employeeCount ||
    current.riskClass !== next.riskClass ||
    current.applicableArticle !== next.applicableArticle ||
    current.applicableStandardCount !== next.applicableStandardCount
  );
}

export function normalizeAssessmentUpdate(
  update: AssessmentUpdate,
  allowsNotApplicable = false,
): AssessmentUpdate {
  const observation = update.observation?.trim() || null;

  if (
    update.selfAssessmentStatus ===
      StandardSelfAssessmentStatus.NOT_APPLICABLE &&
    !allowsNotApplicable
  ) {
    throw new ValidationException([
      {
        field: 'self_assessment_status',
        message:
          'Los estándares exigibles del Artículo 9 no admiten la opción “No aplica”.',
      },
    ]);
  }

  if (
    update.selfAssessmentStatus ===
      StandardSelfAssessmentStatus.NOT_APPLICABLE &&
    !observation
  ) {
    throw new ValidationException([
      {
        field: 'observation',
        message: 'Explica por qué el estándar no aplica antes de guardar.',
      },
    ]);
  }

  return { ...update, observation };
}
