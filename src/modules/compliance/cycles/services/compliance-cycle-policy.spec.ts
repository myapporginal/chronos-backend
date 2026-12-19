import { ValidationException } from '@common/exceptions/validation.exception';
import { StandardSelfAssessmentStatus } from '../types/compliance-cycle.types';
import {
  hasApplicabilityChanged,
  normalizeAssessmentUpdate,
  resolveCycleWindow,
} from './compliance-cycle-policy';

describe('compliance cycle policy', () => {
  it('starts on January 1 when the company existed before the requested year', () => {
    expect(
      resolveCycleWindow(2026, new Date('2024-08-10T15:00:00.000Z')),
    ).toEqual({ startDate: '2026-01-01', endDate: '2026-12-31' });
  });

  it('uses the real company creation date when it starts during the year', () => {
    expect(
      resolveCycleWindow(2026, new Date('2026-04-17T15:00:00.000Z')),
    ).toEqual({ startDate: '2026-04-17', endDate: '2026-12-31' });
  });

  it('calculates the company start date in Colombia at the UTC year boundary', () => {
    expect(
      resolveCycleWindow(2026, new Date('2027-01-01T02:00:00.000Z')),
    ).toEqual({ startDate: '2026-12-31', endDate: '2026-12-31' });
  });

  it('detects a new applicability version from the captured profile', () => {
    expect(
      hasApplicabilityChanged(
        {
          employeeCount: 20,
          riskClass: 2,
          applicableArticle: 9,
          applicableStandardCount: 21,
        },
        {
          employeeCount: 51,
          riskClass: 2,
          applicableArticle: 16,
          applicableStandardCount: 60,
        },
      ),
    ).toBe(true);
  });

  it('does not version an unchanged applicability snapshot', () => {
    const snapshot = {
      employeeCount: 20,
      riskClass: 2,
      applicableArticle: 9,
      applicableStandardCount: 21,
    };

    expect(hasApplicabilityChanged(snapshot, { ...snapshot })).toBe(false);
  });

  it('detects each applicability field independently', () => {
    const snapshot = {
      employeeCount: 20,
      riskClass: 2,
      applicableArticle: 9,
      applicableStandardCount: 21,
    };

    expect(
      hasApplicabilityChanged(snapshot, { ...snapshot, employeeCount: 21 }),
    ).toBe(true);
    expect(
      hasApplicabilityChanged(snapshot, { ...snapshot, riskClass: 3 }),
    ).toBe(true);
    expect(
      hasApplicabilityChanged(snapshot, { ...snapshot, applicableArticle: 16 }),
    ).toBe(true);
    expect(
      hasApplicabilityChanged(snapshot, {
        ...snapshot,
        applicableStandardCount: 60,
      }),
    ).toBe(true);
  });

  it('requires a justification when the self-assessment is not applicable', () => {
    expect(() =>
      normalizeAssessmentUpdate(
        {
          selfAssessmentStatus: StandardSelfAssessmentStatus.NOT_APPLICABLE,
          observation: '   ',
        },
        true,
      ),
    ).toThrow(ValidationException);
  });

  it('rejects not applicable for the 21 enforceable Article 9 standards', () => {
    expect(() =>
      normalizeAssessmentUpdate({
        selfAssessmentStatus: StandardSelfAssessmentStatus.NOT_APPLICABLE,
        observation: 'La empresa considera que no aplica.',
      }),
    ).toThrow(ValidationException);
  });

  it('trims the optional assessment observation', () => {
    expect(
      normalizeAssessmentUpdate({
        selfAssessmentStatus: StandardSelfAssessmentStatus.COMPLIANT,
        observation: '  Revisado con el responsable.  ',
        evidenceVersionIds: ['version-1'],
      }).observation,
    ).toBe('Revisado con el responsable.');
  });

  it('requires selected evidence to declare full compliance', () => {
    expect(() =>
      normalizeAssessmentUpdate({
        selfAssessmentStatus: StandardSelfAssessmentStatus.COMPLIANT,
        observation: null,
        evidenceVersionIds: [],
      }),
    ).toThrow(ValidationException);
  });

  it('requires an explanation when the result is non-compliant', () => {
    expect(() =>
      normalizeAssessmentUpdate({
        selfAssessmentStatus: StandardSelfAssessmentStatus.NON_COMPLIANT,
        observation: '   ',
        evidenceVersionIds: [],
      }),
    ).toThrow(ValidationException);
  });

  it('normalizes duplicate evidence versions before saving the decision', () => {
    expect(
      normalizeAssessmentUpdate({
        selfAssessmentStatus: StandardSelfAssessmentStatus.COMPLIANT,
        observation: null,
        evidenceVersionIds: ['version-1', 'version-1', 'version-2'],
      }).evidenceVersionIds,
    ).toEqual(['version-1', 'version-2']);
  });
});
