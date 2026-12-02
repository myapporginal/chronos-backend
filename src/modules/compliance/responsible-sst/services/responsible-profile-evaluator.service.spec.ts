import { ResponsibleProfileEvaluatorService } from './responsible-profile-evaluator.service';
import { EvidenceType, EducationLevel } from '../types/responsible-sst.types';

describe('ResponsibleProfileEvaluatorService', () => {
  const service = new ResponsibleProfileEvaluatorService();
  const today = new Date('2026-12-02T12:00:00.000Z');

  const completeProfile = {
    fullName: 'Ana Torres',
    documentType: 'CC',
    documentNumber: '1030123456',
    educationLevel: EducationLevel.TECHNICIAN,
    licenseNumber: 'SST-2048',
    licenseExpiresAt: '2027-05-30',
    course50HoursCompletedAt: '2026-04-10',
    experienceMonths: 18,
    designationDate: '2026-11-01',
  };

  const allEvidence = [
    EvidenceType.DESIGNATION,
    EvidenceType.SST_LICENSE,
    EvidenceType.COURSE_50_HOURS,
    EvidenceType.EXPERIENCE_SUPPORT,
  ];

  it('reports every requirement as missing when no profile or evidence exists', () => {
    const result = service.evaluate(null, [], 7, today);

    expect(result.status).toBe('incomplete');
    expect(result.completionPercentage).toBe(0);
    expect(result.missingEvidenceTypes).toEqual(allEvidence);
    expect(result.missingFields).toContain('full_name');
  });

  it('marks a qualifying technician profile as ready for professional review', () => {
    const result = service.evaluate(completeProfile, allEvidence, 7, today);

    expect(result.status).toBe('ready_for_review');
    expect(result.completionPercentage).toBe(100);
    expect(result.canDesignPhaseOne).toBe(true);
    expect(result.alerts).toEqual([]);
  });

  it('does not validate a technician with less than one year of experience', () => {
    const result = service.evaluate(
      { ...completeProfile, experienceMonths: 11 },
      allEvidence,
      7,
      today,
    );

    expect(result.status).toBe('incomplete');
    expect(result.canDesignPhaseOne).toBe(false);
    expect(result.alerts).toContainEqual(
      expect.objectContaining({ code: 'INSUFFICIENT_EXPERIENCE' }),
    );
  });

  it('blocks readiness when the SST license is expired', () => {
    const result = service.evaluate(
      { ...completeProfile, licenseExpiresAt: '2026-12-01' },
      allEvidence,
      7,
      today,
    );

    expect(result.status).toBe('incomplete');
    expect(result.canDesignPhaseOne).toBe(false);
    expect(result.alerts).toContainEqual(
      expect.objectContaining({ code: 'LICENSE_EXPIRED' }),
    );
  });

  it('warns without blocking when the license expires within 30 days', () => {
    const result = service.evaluate(
      { ...completeProfile, licenseExpiresAt: '2026-12-20' },
      allEvidence,
      7,
      today,
    );

    expect(result.status).toBe('ready_for_review');
    expect(result.alerts).toContainEqual(
      expect.objectContaining({ code: 'LICENSE_EXPIRING' }),
    );
  });

  it('requires a separate professional review outside the seven-standard route', () => {
    const result = service.evaluate(completeProfile, allEvidence, 21, today);

    expect(result.status).toBe('ready_for_review');
    expect(result.canDesignPhaseOne).toBeNull();
    expect(result.validationScope).toBe('professional_review_required');
  });
});
