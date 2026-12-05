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
    const result = service.evaluate(null, [], 3, today);

    expect(result.status).toBe('incomplete');
    expect(result.completionPercentage).toBe(0);
    expect(result.missingEvidenceTypes).toEqual(allEvidence);
    expect(result.missingFields).toContain('full_name');
  });

  it('marks a qualifying technician profile as ready for professional review', () => {
    const result = service.evaluate(completeProfile, allEvidence, 3, today);

    expect(result.status).toBe('ready_for_review');
    expect(result.completionPercentage).toBe(100);
    expect(result.canDesignCurrentScope).toBe(true);
    expect(result.alerts).toEqual([]);
  });

  it('does not validate a technician with less than one year of experience', () => {
    const result = service.evaluate(
      { ...completeProfile, experienceMonths: 11 },
      allEvidence,
      3,
      today,
    );

    expect(result.status).toBe('incomplete');
    expect(result.canDesignCurrentScope).toBe(false);
    expect(result.alerts).toContainEqual(
      expect.objectContaining({ code: 'INSUFFICIENT_EXPERIENCE' }),
    );
  });

  it('blocks readiness when the SST license is expired', () => {
    const result = service.evaluate(
      { ...completeProfile, licenseExpiresAt: '2026-12-01' },
      allEvidence,
      3,
      today,
    );

    expect(result.status).toBe('incomplete');
    expect(result.canDesignCurrentScope).toBe(false);
    expect(result.alerts).toContainEqual(
      expect.objectContaining({ code: 'LICENSE_EXPIRED' }),
    );
  });

  it('warns without blocking when the license expires within 30 days', () => {
    const result = service.evaluate(
      { ...completeProfile, licenseExpiresAt: '2026-12-20' },
      allEvidence,
      3,
      today,
    );

    expect(result.status).toBe('ready_for_review');
    expect(result.alerts).toContainEqual(
      expect.objectContaining({ code: 'LICENSE_EXPIRING' }),
    );
  });

  it('requires two years of experience from a technologist under Article 9', () => {
    const result = service.evaluate(
      {
        ...completeProfile,
        educationLevel: EducationLevel.TECHNOLOGIST,
        experienceMonths: 23,
      },
      allEvidence,
      9,
      today,
    );

    expect(result.status).toBe('incomplete');
    expect(result.canDesignCurrentScope).toBe(false);
    expect(result.validationScope).toBe('article_9');
    expect(result.alerts).toContainEqual(
      expect.objectContaining({ code: 'INSUFFICIENT_EXPERIENCE' }),
    );
  });

  it('rejects a technician under Article 9 even with two years of experience', () => {
    const result = service.evaluate(
      { ...completeProfile, experienceMonths: 24 },
      allEvidence,
      9,
      today,
    );

    expect(result.status).toBe('incomplete');
    expect(result.canDesignCurrentScope).toBe(false);
    expect(result.alerts).toContainEqual(
      expect.objectContaining({ code: 'EDUCATION_LEVEL_NOT_ALLOWED' }),
    );
  });

  it('accepts a professional profile under Article 9 without a minimum experience rule', () => {
    const result = service.evaluate(
      {
        ...completeProfile,
        educationLevel: EducationLevel.PROFESSIONAL,
        experienceMonths: 0,
      },
      allEvidence,
      9,
      today,
    );

    expect(result.status).toBe('ready_for_review');
    expect(result.canDesignCurrentScope).toBe(true);
    expect(result.validationScope).toBe('article_9');
  });
});
