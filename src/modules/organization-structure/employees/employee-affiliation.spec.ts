import { AffiliationStatus, evaluateAffiliation } from './employee-affiliation';

describe('evaluateAffiliation', () => {
  it('lists the affiliation data that is still missing', () => {
    expect(
      evaluateAffiliation({
        epsName: 'SURA',
        afpName: null,
        arlName: '',
        affiliationCheckedAt: null,
      }),
    ).toEqual({
      status: AffiliationStatus.MISSING_INFORMATION,
      missingFields: ['afp_name', 'arl_name'],
    });
  });

  it('keeps complete information pending until someone records a review date', () => {
    expect(
      evaluateAffiliation({
        epsName: 'SURA',
        afpName: 'Protección',
        arlName: 'SURA',
        affiliationCheckedAt: null,
      }).status,
    ).toBe(AffiliationStatus.PENDING_REVIEW);
  });

  it('marks complete information as reviewed without claiming compliance', () => {
    expect(
      evaluateAffiliation({
        epsName: 'SURA',
        afpName: 'Protección',
        arlName: 'SURA',
        affiliationCheckedAt: '2026-12-02',
      }).status,
    ).toBe(AffiliationStatus.INFORMATION_REVIEWED);
  });
});
