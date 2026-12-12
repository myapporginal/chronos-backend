import {
  SharedComplianceDomain,
  resolveSharedStandardCodes,
  selectApplicabilityArticle,
} from './shared-standard-context';

describe('shared standard context', () => {
  it.each([
    [SharedComplianceDomain.RESPONSIBLE_SST, 3, ['ART3-01']],
    [SharedComplianceDomain.RESPONSIBLE_SST, 9, ['ART9-01']],
    [SharedComplianceDomain.SOCIAL_SECURITY, 3, ['ART3-02']],
    [SharedComplianceDomain.SOCIAL_SECURITY, 9, ['ART9-03']],
    [SharedComplianceDomain.ANNUAL_PLAN, 3, ['ART3-04']],
    [SharedComplianceDomain.ANNUAL_PLAN, 9, ['ART9-08']],
    [SharedComplianceDomain.MEDICAL_EVALUATIONS, 3, ['ART3-05']],
    [SharedComplianceDomain.MEDICAL_EVALUATIONS, 9, ['ART9-12']],
    [SharedComplianceDomain.MEDICAL_RESTRICTIONS, 3, ['ART3-05']],
    [SharedComplianceDomain.MEDICAL_RESTRICTIONS, 9, ['ART9-13']],
    [SharedComplianceDomain.RISK_MATRIX, 3, ['ART3-06']],
    [SharedComplianceDomain.RISK_MATRIX, 9, ['ART9-16']],
    [SharedComplianceDomain.CONTROL_MEASURES, 3, ['ART3-07']],
    [SharedComplianceDomain.CONTROL_MEASURES, 9, ['ART9-16']],
  ])(
    'maps %s under Article %s without mixing regimes',
    (domain, article, expected) => {
      expect(resolveSharedStandardCodes(domain, article)).toEqual(expected);
    },
  );

  it('does not invent Article 16 codes while its catalog is outside this phase', () => {
    expect(
      resolveSharedStandardCodes(SharedComplianceDomain.ANNUAL_PLAN, 16),
    ).toEqual([]);
  });

  it('selects the applicability version active on the domain record date', () => {
    expect(
      selectApplicabilityArticle(
        [
          {
            applicableArticle: 3,
            effectiveFrom: new Date('2026-01-01T05:00:00.000Z'),
            effectiveTo: new Date('2026-06-01T15:00:00.000Z'),
          },
          {
            applicableArticle: 9,
            effectiveFrom: new Date('2026-06-01T15:00:00.000Z'),
            effectiveTo: null,
          },
        ],
        new Date('2026-05-10T17:00:00.000Z'),
      ),
    ).toBe(3);
  });

  it('uses the first captured snapshot for an earlier date in the same cycle', () => {
    expect(
      selectApplicabilityArticle(
        [
          {
            applicableArticle: 9,
            effectiveFrom: new Date('2026-03-10T14:00:00.000Z'),
            effectiveTo: null,
          },
        ],
        new Date('2026-01-15T17:00:00.000Z'),
      ),
    ).toBe(9);
  });
});
