import { MedicalProviderQualification } from '../types/medical-evaluation.types';

const EXCEPTION_DEPARTMENTS = new Set([
  'amazonas',
  'arauca',
  'choco',
  'guainia',
  'guaviare',
  'san andres',
  'putumayo',
  'vaupes',
  'vichada',
]);

interface ProviderProfile {
  qualification: MedicalProviderQualification;
  license: string;
  department: string | null;
  experienceMonths: number | null;
  healthAuthorityRegistration: string | null;
}

export interface ProviderProfileError {
  field: string;
  message: string;
}

export function evaluateMedicalProviderProfile(
  profile: ProviderProfile,
): ProviderProfileError[] {
  const errors: ProviderProfileError[] = [];
  if (!profile.license.trim()) {
    errors.push({
      field: 'provider_license',
      message: 'La licencia del médico evaluador es obligatoria.',
    });
  }
  if (
    profile.qualification ===
    MedicalProviderQualification.AUTHORIZED_TERRITORIAL_EXCEPTION
  ) {
    if (!EXCEPTION_DEPARTMENTS.has(normalize(profile.department))) {
      errors.push({
        field: 'provider_department',
        message:
          'La excepción territorial solo aplica en los departamentos previstos por la resolución.',
      });
    }
    if ((profile.experienceMonths ?? 0) < 24) {
      errors.push({
        field: 'provider_experience_months',
        message: 'La excepción exige al menos 24 meses de experiencia en SST.',
      });
    }
    if (!profile.healthAuthorityRegistration?.trim()) {
      errors.push({
        field: 'provider_health_authority_registration',
        message:
          'Registra la inscripción ante la Secretaría de Salud correspondiente.',
      });
    }
  }
  return errors;
}

function normalize(value: string | null): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
