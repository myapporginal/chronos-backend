import {
  HEALTH_DIAGNOSIS_COMPONENT_KEYS,
  validateHealthDiagnosisClosure,
} from './health-diagnosis-closure';

describe('validateHealthDiagnosisClosure', () => {
  const validInput = {
    populationTotal: 12,
    missingBirthDate: 0,
    missingReportedSex: 0,
    missingEducation: 0,
    evidenceDocumentId: 'evidence-id',
    isAnonymized: true,
    completedComponents: [...HEALTH_DIAGNOSIS_COMPONENT_KEYS],
    conclusion: 'Se prioriza el control del riesgo biomecánico.',
    priorityCount: 1,
    responsibleName: 'Laura SST',
  };

  it('allows closure only when the profile and the aggregated diagnosis are complete', () => {
    expect(validateHealthDiagnosisClosure(validInput)).toEqual([]);
  });

  it('reports every unmet precondition with a local field', () => {
    const errors = validateHealthDiagnosisClosure({
      ...validInput,
      populationTotal: 0,
      missingBirthDate: 2,
      missingReportedSex: 1,
      missingEducation: 3,
      evidenceDocumentId: null,
      isAnonymized: false,
      completedComponents: [],
      conclusion: '',
      priorityCount: 0,
      responsibleName: null,
    });

    expect(errors.map((error) => error.field)).toEqual(
      expect.arrayContaining([
        'population',
        'birth_date',
        'reported_sex',
        'education_level',
        'evidence',
        'is_anonymized',
        'components',
        'conclusion',
        'priorities',
        'responsible',
      ]),
    );
  });

  it.each([
    ['missingBirthDate', 'birth_date'],
    ['missingReportedSex', 'reported_sex'],
    ['missingEducation', 'education_level'],
  ] as const)(
    'rejects a single missing demographic value in %s',
    (property, field) => {
      const errors = validateHealthDiagnosisClosure({
        ...validInput,
        [property]: 1,
      });

      expect(errors).toEqual([expect.objectContaining({ field })]);
    },
  );
});
