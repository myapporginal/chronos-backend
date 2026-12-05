import { MedicalProviderQualification } from '../types/medical-evaluation.types';
import { evaluateMedicalProviderProfile } from './medical-provider-profile-policy';

describe('evaluateMedicalProviderProfile', () => {
  it('accepts an occupational medicine specialist with an SST license', () => {
    expect(
      evaluateMedicalProviderProfile({
        qualification:
          MedicalProviderQualification.OCCUPATIONAL_MEDICINE_SPECIALIST,
        license: 'SST-123',
        department: null,
        experienceMonths: null,
        healthAuthorityRegistration: null,
      }),
    ).toEqual([]);
  });

  it('requires the complete territorial exception profile', () => {
    expect(
      evaluateMedicalProviderProfile({
        qualification:
          MedicalProviderQualification.AUTHORIZED_TERRITORIAL_EXCEPTION,
        license: 'MED-123',
        department: 'Cundinamarca',
        experienceMonths: 12,
        healthAuthorityRegistration: null,
      }).map((error) => error.field),
    ).toEqual([
      'provider_department',
      'provider_experience_months',
      'provider_health_authority_registration',
    ]);
  });
});
