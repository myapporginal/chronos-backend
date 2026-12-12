import { MedicalRestrictionStatus } from './services/medical-restriction-policy';

export { MedicalRestrictionStatus };

export enum MedicalRecommendationType {
  TEMPORARY_RESTRICTION = 'temporary_restriction',
  PERMANENT_RESTRICTION = 'permanent_restriction',
  MEDICAL_RECOMMENDATION = 'medical_recommendation',
  REHABILITATION = 'rehabilitation',
  QUALIFICATION = 'qualification',
}

export enum MedicalActionType {
  PENDING = 'pending',
  WORK_ADJUSTMENT = 'work_adjustment',
  JOB_RELOCATION = 'job_relocation',
  SCHEDULE_ADJUSTMENT = 'schedule_adjustment',
  REHABILITATION = 'rehabilitation',
  QUALIFICATION_REFERRAL = 'qualification_referral',
  OTHER = 'other',
}

export enum MedicalReferralType {
  NONE = 'none',
  EPS = 'eps',
  ARL = 'arl',
  QUALIFICATION_BOARD = 'qualification_board',
}

export const MEDICAL_RESTRICTION_PRIVACY_NOTICE =
  'Chronos conserva únicamente la indicación ocupacional y la actuación empresarial. No registres diagnósticos, síntomas, resultados clínicos ni historias clínicas.';
