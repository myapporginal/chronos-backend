export enum ComplianceCycleStatus {
  ACTIVE = 'active',
  CLOSED = 'closed',
}

export enum StandardPreparationStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  READY_FOR_REVIEW = 'ready_for_review',
}

export enum StandardSelfAssessmentStatus {
  NOT_EVALUATED = 'not_evaluated',
  COMPLIANT = 'compliant',
  NON_COMPLIANT = 'non_compliant',
  NOT_APPLICABLE = 'not_applicable',
}

export interface ApplicabilitySnapshot {
  employeeCount: number;
  riskClass: number;
  applicableArticle: number;
  applicableStandardCount: number;
}

export interface AssessmentUpdate {
  selfAssessmentStatus: StandardSelfAssessmentStatus;
  observation?: string | null;
  evidenceVersionIds?: string[];
}

export interface SelectedEvidenceSnapshot {
  versionId: string;
  documentId: string;
  originalName: string;
  version: number;
  contentHash: string;
  classification: string;
}

export interface StandardResponsibilityPersonSnapshot {
  employeeId: string;
  name: string;
}

export interface StandardResponsibilityUpdate {
  primaryEmployeeId: string;
  collaboratorEmployeeIds: string[];
}
