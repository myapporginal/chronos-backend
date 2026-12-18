export enum TrainingModality {
  ONSITE = 'onsite',
  VIRTUAL = 'virtual',
  HYBRID = 'hybrid',
}

export enum TrainingStatus {
  SCHEDULED = 'scheduled',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum AttendanceMethod {
  PUBLIC_LINK = 'public_link',
  MANUAL = 'manual',
}

export enum TrainingEvaluationResult {
  PENDING = 'pending',
  PASSED = 'passed',
  FAILED = 'failed',
}

export const TRAINING_CONFIRMATION_STATEMENT =
  'Confirmo que participé en la capacitación indicada. Este registro deja constancia de asistencia y no constituye una firma electrónica certificada.';
