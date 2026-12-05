export enum MedicalEvaluationType {
  PRE_EMPLOYMENT = 'pre_employment',
  PERIODIC = 'periodic',
  EXIT = 'exit',
}

export enum MedicalAptitude {
  FIT = 'fit',
  FIT_WITH_RESTRICTIONS = 'fit_with_restrictions',
  UNFIT = 'unfit',
}

export enum MedicalProviderQualification {
  OCCUPATIONAL_MEDICINE_SPECIALIST = 'occupational_medicine_specialist',
  SST_SPECIALIST = 'sst_specialist',
  AUTHORIZED_TERRITORIAL_EXCEPTION = 'authorized_territorial_exception',
}

export const MEDICAL_EVALUATION_PRIVACY_NOTICE =
  'Chronos registra únicamente el concepto ocupacional necesario. No almacenes diagnósticos, resultados clínicos ni historias clínicas.';
