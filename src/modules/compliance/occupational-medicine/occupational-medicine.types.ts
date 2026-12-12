export enum OccupationalMedicineActivityType {
  OCCUPATIONAL_MEDICINE = 'occupational_medicine',
  PREVENTION = 'prevention',
  HEALTH_PROMOTION = 'health_promotion',
  EPIDEMIOLOGICAL_SURVEILLANCE = 'epidemiological_surveillance',
}

export enum OccupationalMedicineSourceType {
  HEALTH_DIAGNOSIS = 'health_diagnosis',
  PRIORITY_RISK = 'priority_risk',
}

export enum OccupationalMedicineActivityStatus {
  PLANNED = 'planned',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export type OccupationalMedicineNextAction =
  | 'review_sources'
  | 'plan_activity'
  | 'record_execution'
  | 'follow_up'
  | 'documented';
