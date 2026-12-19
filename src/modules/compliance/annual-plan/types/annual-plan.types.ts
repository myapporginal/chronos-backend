export enum AnnualPlanStatus {
  DRAFT = 'draft',
  ACCEPTED = 'accepted',
}

export enum PlanActivityStatus {
  PLANNED = 'planned',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum PlanActivitySource {
  MANUAL = 'manual',
  TRAINING = 'training',
  PRIORITY_RISK = 'priority_risk',
  CONTROL_MEASURE = 'control_measure',
  INVESTIGATION_ACTION = 'investigation_action',
  MANAGEMENT_REVIEW_DECISION = 'management_review_decision',
  STANDARD_ASSESSMENT = 'standard_assessment',
}

export interface StandardAssessmentSourceSnapshot {
  standardCode: string;
  assessmentVersion: number;
  finding: string;
  reviewedAt: string;
}

export const ANNUAL_PLAN_DECLARATION_VERSION = 'annual-plan-v1';
export const ANNUAL_PLAN_DECLARATION_TEXT =
  'Confirmo que revisé el Plan Anual de Trabajo del SG-SST y acepto esta versión en calidad de representante legal.';
