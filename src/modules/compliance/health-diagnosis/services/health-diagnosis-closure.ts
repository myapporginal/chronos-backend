export const HEALTH_DIAGNOSIS_COMPONENT_KEYS = [
  'sociodemographic_profile',
  'past_exposure',
  'current_exposure',
  'symptoms',
  'general_test_results',
  'aggregated_diagnoses',
  'analysis',
  'recommendations',
] as const;

export type HealthDiagnosisComponentKey =
  (typeof HEALTH_DIAGNOSIS_COMPONENT_KEYS)[number];

export interface ClosureValidationInput {
  populationTotal: number;
  missingBirthDate: number;
  missingReportedSex: number;
  missingEducation: number;
  evidenceDocumentId: string | null;
  isAnonymized: boolean;
  completedComponents: HealthDiagnosisComponentKey[];
  conclusion: string;
  priorityCount: number;
  responsibleName: string | null;
}

export interface ClosureError {
  field: string;
  message: string;
}

export function validateHealthDiagnosisClosure(
  input: ClosureValidationInput,
): ClosureError[] {
  return [
    closureError(input.populationTotal === 0, {
      field: 'population',
      message: 'No hay población activa en la fecha de corte.',
    }),
    closureError(input.missingBirthDate > 0, {
      field: 'birth_date',
      message: 'Completa la fecha de nacimiento de la población.',
    }),
    closureError(input.missingReportedSex > 0, {
      field: 'reported_sex',
      message: 'Completa el sexo reportado de la población.',
    }),
    closureError(input.missingEducation > 0, {
      field: 'education_level',
      message: 'Completa la escolaridad de la población.',
    }),
    closureError(!input.evidenceDocumentId, {
      field: 'evidence',
      message: 'Carga el diagnóstico consolidado en PDF.',
    }),
    closureError(!input.isAnonymized, {
      field: 'is_anonymized',
      message: 'Confirma que el documento no contiene datos individuales.',
    }),
    closureError(hasMissingComponents(input.completedComponents), {
      field: 'components',
      message: 'Confirma los ocho componentes del diagnóstico.',
    }),
    closureError(!input.conclusion.trim(), {
      field: 'conclusion',
      message: 'Registra la conclusión consolidada.',
    }),
    closureError(input.priorityCount === 0, {
      field: 'priorities',
      message: 'Registra al menos una prioridad o recomendación.',
    }),
    closureError(!input.responsibleName, {
      field: 'responsible',
      message: 'Configura el responsable activo del SG-SST.',
    }),
  ].filter((error): error is ClosureError => error !== null);
}

function hasMissingComponents(
  completedComponents: HealthDiagnosisComponentKey[],
): boolean {
  const completed = new Set(completedComponents);
  return HEALTH_DIAGNOSIS_COMPONENT_KEYS.some((key) => !completed.has(key));
}

function closureError(
  invalid: boolean,
  error: ClosureError,
): ClosureError | null {
  return invalid ? error : null;
}
