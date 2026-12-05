export enum WorkEventType {
  INCIDENT = 'incident',
  WORK_ACCIDENT = 'work_accident',
  OCCUPATIONAL_DISEASE = 'occupational_disease',
}

export enum AccidentSeverity {
  NON_SERIOUS = 'non_serious',
  SERIOUS = 'serious',
  FATAL = 'fatal',
}

export enum ReportRecipient {
  ARL = 'arl',
  EPS = 'eps',
  TERRITORIAL_OFFICE = 'territorial_office',
}

export enum ReportEvidenceType {
  REPORT_FORM = 'report_form',
  SUBMISSION_RECEIPT = 'submission_receipt',
}

export enum HolidayPolicy {
  COLOMBIA_LAW_51_1983 = 'colombia_law_51_1983',
}

export enum InvestigationStatus {
  DRAFT = 'draft',
  IN_REVIEW = 'in_review',
  CLOSED = 'closed',
}

export enum InvestigationReviewStatus {
  PENDING = 'pending',
  CHANGES_REQUESTED = 'changes_requested',
  APPROVED = 'approved',
  CLOSED = 'closed',
}

export enum InvestigationAcceptanceKind {
  INVESTIGATOR = 'investigator',
  LEGAL_REPRESENTATIVE = 'legal_representative',
  DELEGATE = 'delegate',
}

export enum InvestigationParticipantRole {
  AREA_RESPONSIBLE = 'area_responsible',
  COPASST_OR_VIGIA = 'copasst_or_vigia',
  SST_RESPONSIBLE = 'sst_responsible',
  LICENSED_SST_PROFESSIONAL = 'licensed_sst_professional',
  OTHER = 'other',
}

export enum InvestigationParticipantSource {
  INTERNAL = 'internal',
  EXTERNAL = 'external',
}

export enum InvestigationCauseLevel {
  IMMEDIATE = 'immediate',
  BASIC = 'basic',
}

export enum InvestigationCauseNature {
  ACT = 'act',
  CONDITION = 'condition',
}

export enum InvestigationActionInterventionLevel {
  SOURCE = 'source',
  WORK_ENVIRONMENT = 'work_environment',
  WORKER = 'worker',
}

export enum InvestigationActionStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export enum InvestigationActionEffectiveness {
  PENDING_VERIFICATION = 'pending_verification',
  EFFECTIVE = 'effective',
  PARTIALLY_EFFECTIVE = 'partially_effective',
  INEFFECTIVE = 'ineffective',
}

export interface FieldIssue {
  field: string;
  message: string;
}
