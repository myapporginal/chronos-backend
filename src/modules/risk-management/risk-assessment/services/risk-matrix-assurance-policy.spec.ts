import {
  evaluateMatrixReview,
  getArlEvidenceStatus,
} from './risk-matrix-assurance-policy';

describe('RiskMatrixAssurancePolicy', () => {
  it('requires ARL evidence for the current version without blocking approval', () => {
    expect(getArlEvidenceStatus(3, [1, 2])).toBe('pending');
    expect(getArlEvidenceStatus(3, [1, 3])).toBe('registered');
  });

  it('prioritizes a reported change over the annual review date', () => {
    expect(
      evaluateMatrixReview({
        currentVersion: 2,
        latestApprovedVersion: 1,
        latestApprovedAt: new Date('2026-01-01T12:00:00.000Z'),
        openTriggerCount: 1,
        today: new Date('2026-03-01T12:00:00.000Z'),
      }),
    ).toEqual({ status: 'change_reported', nextReviewDate: '2027-01-01' });
  });

  it('marks a new draft version as revision in progress', () => {
    expect(
      evaluateMatrixReview({
        currentVersion: 2,
        latestApprovedVersion: 1,
        latestApprovedAt: new Date('2026-01-01T12:00:00.000Z'),
        openTriggerCount: 0,
        today: new Date('2026-03-01T12:00:00.000Z'),
      }).status,
    ).toBe('revision_in_progress');
  });

  it('marks the annual review due soon and overdue at stable boundaries', () => {
    const context = {
      currentVersion: 1,
      latestApprovedVersion: 1,
      latestApprovedAt: new Date('2026-01-01T12:00:00.000Z'),
      openTriggerCount: 0,
    };
    expect(
      evaluateMatrixReview({
        ...context,
        today: new Date('2026-12-15T12:00:00.000Z'),
      }).status,
    ).toBe('due_soon');
    expect(
      evaluateMatrixReview({
        ...context,
        today: new Date('2027-01-02T12:00:00.000Z'),
      }).status,
    ).toBe('overdue');
  });
});
