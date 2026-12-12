export enum SharedComplianceDomain {
  RESPONSIBLE_SST = 'responsible_sst',
  SOCIAL_SECURITY = 'social_security',
  TRAINING = 'training',
  ANNUAL_PLAN = 'annual_plan',
  MEDICAL_EVALUATIONS = 'medical_evaluations',
  MEDICAL_RESTRICTIONS = 'medical_restrictions',
  RISK_MATRIX = 'risk_matrix',
  CONTROL_MEASURES = 'control_measures',
}

interface ApplicabilityPeriod {
  applicableArticle: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

const STANDARD_CODES: Record<
  SharedComplianceDomain,
  Partial<Record<number, readonly string[]>>
> = {
  [SharedComplianceDomain.RESPONSIBLE_SST]: {
    3: ['ART3-01'],
    9: ['ART9-01'],
  },
  [SharedComplianceDomain.SOCIAL_SECURITY]: {
    3: ['ART3-02'],
    9: ['ART9-03'],
  },
  [SharedComplianceDomain.TRAINING]: {
    3: ['ART3-03'],
    9: ['ART9-06'],
  },
  [SharedComplianceDomain.ANNUAL_PLAN]: {
    3: ['ART3-04'],
    9: ['ART9-08'],
  },
  [SharedComplianceDomain.MEDICAL_EVALUATIONS]: {
    3: ['ART3-05'],
    9: ['ART9-12'],
  },
  [SharedComplianceDomain.MEDICAL_RESTRICTIONS]: {
    3: ['ART3-05'],
    9: ['ART9-13'],
  },
  [SharedComplianceDomain.RISK_MATRIX]: {
    3: ['ART3-06'],
    9: ['ART9-16'],
  },
  [SharedComplianceDomain.CONTROL_MEASURES]: {
    3: ['ART3-07'],
    9: ['ART9-16'],
  },
};

export function resolveSharedStandardCodes(
  domain: SharedComplianceDomain,
  applicableArticle: number,
): string[] {
  return [...(STANDARD_CODES[domain][applicableArticle] ?? [])];
}

export function selectApplicabilityArticle(
  periods: ApplicabilityPeriod[],
  referenceDate: Date,
): number | null {
  if (periods.length === 0) return null;
  const sorted = [...periods].sort(
    (left, right) =>
      left.effectiveFrom.getTime() - right.effectiveFrom.getTime(),
  );
  const matching = sorted.find(
    (period) =>
      period.effectiveFrom <= referenceDate &&
      (!period.effectiveTo || referenceDate < period.effectiveTo),
  );
  return matching?.applicableArticle ?? sorted[0].applicableArticle;
}
