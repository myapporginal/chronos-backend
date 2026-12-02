import { Injectable } from '@nestjs/common';
import {
  ApplicabilityDto,
  ApplicabilityTier,
  PhaseOneCoverageStatus,
} from '../dtos/applicability.dto';

const PHASE_ONE_STANDARD_COUNT = 7;

@Injectable()
export class ApplicabilityService {
  calculate(employeeCount: number, riskClass: number): ApplicabilityDto {
    if (riskClass >= 4 || employeeCount > 50) {
      return this.result(ApplicabilityTier.PHASE_THREE, 16, 60);
    }

    if (employeeCount > 10) {
      return this.result(ApplicabilityTier.PHASE_TWO, 9, 21);
    }

    return this.result(ApplicabilityTier.PHASE_ONE, 3, 7);
  }

  private result(
    tier: ApplicabilityTier,
    article: number,
    applicableStandardCount: number,
  ): ApplicabilityDto {
    const additionalStandardCount =
      applicableStandardCount - PHASE_ONE_STANDARD_COUNT;
    const hasFullPhaseOneScope = additionalStandardCount === 0;

    return {
      tier,
      article,
      applicable_standard_count: applicableStandardCount,
      phase_one_standard_count: PHASE_ONE_STANDARD_COUNT,
      additional_standard_count: additionalStandardCount,
      coverage_status: hasFullPhaseOneScope
        ? PhaseOneCoverageStatus.FULL
        : PhaseOneCoverageStatus.PARTIAL,
      summary: hasFullPhaseOneScope
        ? 'A tu empresa le aplican los 7 estándares incluidos en la Fase 1.'
        : `A tu empresa le aplican ${applicableStandardCount} estándares. La Fase 1 cubre los 7 estándares base y faltan ${additionalStandardCount} módulos adicionales.`,
    };
  }
}
