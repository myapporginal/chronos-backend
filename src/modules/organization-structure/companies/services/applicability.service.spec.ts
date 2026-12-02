import { ApplicabilityTier, PhaseOneCoverageStatus } from '../dtos/applicability.dto';
import { ApplicabilityService } from './applicability.service';

describe('ApplicabilityService', () => {
  const service = new ApplicabilityService();

  it.each([1, 2, 3])(
    'assigns 7 standards to up to 10 workers in risk class %s',
    (riskClass) => {
      const result = service.calculate(10, riskClass);

      expect(result.tier).toBe(ApplicabilityTier.PHASE_ONE);
      expect(result.applicable_standard_count).toBe(7);
      expect(result.coverage_status).toBe(PhaseOneCoverageStatus.FULL);
    },
  );

  it('assigns 21 standards to 11–50 workers in risk classes I–III', () => {
    const result = service.calculate(11, 2);

    expect(result.tier).toBe(ApplicabilityTier.PHASE_TWO);
    expect(result.applicable_standard_count).toBe(21);
    expect(result.additional_standard_count).toBe(14);
  });

  it.each([4, 5])(
    'assigns 60 standards to risk class %s regardless of company size',
    (riskClass) => {
      const result = service.calculate(1, riskClass);

      expect(result.tier).toBe(ApplicabilityTier.PHASE_THREE);
      expect(result.applicable_standard_count).toBe(60);
      expect(result.additional_standard_count).toBe(53);
    },
  );

  it('assigns 60 standards when the company has more than 50 workers', () => {
    expect(service.calculate(51, 1).applicable_standard_count).toBe(60);
  });
});
