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
  const evidenceVersionIds = update.evidenceVersionIds
    ? [...new Set(update.evidenceVersionIds)]
    : [];
  const error = assessmentValidationError(
    update.selfAssessmentStatus,
    observation,
    evidenceVersionIds,
    allowsNotApplicable,
  );

  if (error) throw new ValidationException([error]);
  return { ...update, observation, evidenceVersionIds };
}

function assessmentValidationError(
  status: StandardSelfAssessmentStatus,
  observation: string | null,
  evidenceVersionIds: string[],
  allowsNotApplicable: boolean,
): { field: string; message: string } | null {
  if (
    status === StandardSelfAssessmentStatus.NOT_APPLICABLE &&
    !allowsNotApplicable
  ) {
    return {
      field: 'self_assessment_status',
      message:
        'Los estándares exigibles del Artículo 9 no admiten la opción “No aplica”.',
    };
  }
  if (
    status === StandardSelfAssessmentStatus.COMPLIANT &&
    evidenceVersionIds.length === 0
  ) {
    return {
      field: 'evidence_version_ids',
      message:
        'Selecciona al menos una evidencia que sustente el cumplimiento.',
    };
  }
  if (status === StandardSelfAssessmentStatus.NON_COMPLIANT && !observation) {
    return {
      field: 'observation',
      message: 'Explica qué falta para cumplir antes de guardar.',
    };
  }
  if (status === StandardSelfAssessmentStatus.NOT_APPLICABLE && !observation) {
    return {
      field: 'observation',
      message: 'Explica por qué el estándar no aplica antes de guardar.',
    };
  }
  return null;
}
