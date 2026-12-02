export enum EducationLevel {
  TECHNICIAN = 'technician',
  TECHNOLOGIST = 'technologist',
  PROFESSIONAL = 'professional',
  POSTGRADUATE = 'postgraduate',
}

export enum EvidenceType {
  DESIGNATION = 'designation',
  SST_LICENSE = 'sst_license',
  COURSE_50_HOURS = 'course_50_hours',
  EXPERIENCE_SUPPORT = 'experience_support',
}

export type ResponsibleEvaluationStatus = 'incomplete' | 'ready_for_review';

export type ValidationScope =
  | 'article_4_phase_one'
  | 'professional_review_required';

export interface ResponsibleProfileSnapshot {
  fullName: string;
  documentType: string;
  documentNumber: string;
  educationLevel: EducationLevel;
  licenseNumber: string;
  licenseExpiresAt: string;
  course50HoursCompletedAt: string;
  experienceMonths: number;
  designationDate: string;
}

export interface ResponsibleAlert {
  code: 'LICENSE_EXPIRED' | 'LICENSE_EXPIRING' | 'INSUFFICIENT_EXPERIENCE';
  level: 'warning' | 'critical';
  message: string;
}

export interface ResponsibleEvaluation {
  status: ResponsibleEvaluationStatus;
  completionPercentage: number;
  missingFields: string[];
  missingEvidenceTypes: EvidenceType[];
  alerts: ResponsibleAlert[];
  canDesignPhaseOne: boolean | null;
  validationScope: ValidationScope;
}
