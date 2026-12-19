import {
  EvidenceDeadlineKind,
  EvidenceVigencyState,
  evaluateEvidenceVigency,
  validateEvidenceVigency,
  summarizeEvidenceVigencies,
} from './evidence-vigency-policy';

describe('evidence vigency policy', () => {
  it('keeps evidence without an expiry or review reminder as informational', () => {
    expect(
      evaluateEvidenceVigency(
        { validUntil: null, reviewDueOn: null, warningDays: 30 },
        '2026-12-19',
      ),
    ).toEqual({
      state: EvidenceVigencyState.WITHOUT_EXPIRY,
      kind: null,
      dueOn: null,
      daysRemaining: null,
    });
  });

  it('distinguishes current, due-soon and expired evidence at the date boundaries', () => {
    expect(
      evaluateEvidenceVigency(
        { validUntil: '2027-02-01', reviewDueOn: null, warningDays: 30 },
        '2026-12-19',
      ).state,
    ).toBe(EvidenceVigencyState.CURRENT);
    expect(
      evaluateEvidenceVigency(
        { validUntil: '2027-01-18', reviewDueOn: null, warningDays: 30 },
        '2026-12-19',
      ).state,
    ).toBe(EvidenceVigencyState.DUE_SOON);
    expect(
      evaluateEvidenceVigency(
        { validUntil: '2026-12-19', reviewDueOn: null, warningDays: 30 },
        '2026-12-19',
      ).state,
    ).toBe(EvidenceVigencyState.CURRENT);
    expect(
      evaluateEvidenceVigency(
        { validUntil: '2026-12-18', reviewDueOn: null, warningDays: 30 },
        '2026-12-19',
      ).state,
    ).toBe(EvidenceVigencyState.OVERDUE);
  });

  it('marks an administrative review without presenting it as document expiry', () => {
    expect(
      evaluateEvidenceVigency(
        { validUntil: null, reviewDueOn: '2026-12-20', warningDays: 15 },
        '2026-12-19',
      ),
    ).toEqual({
      state: EvidenceVigencyState.DUE_SOON,
      kind: EvidenceDeadlineKind.REVIEW,
      dueOn: '2026-12-20',
      daysRemaining: 1,
    });
  });

  it('requires a source for a configured date and rejects competing deadlines', () => {
    expect(
      validateEvidenceVigency({
        validFrom: null,
        validUntil: '2027-01-31',
        reviewDueOn: null,
        source: null,
        warningDays: 30,
      }),
    ).toContainEqual(expect.objectContaining({ field: 'validity_source' }));
    expect(
      validateEvidenceVigency({
        validFrom: null,
        validUntil: '2027-01-31',
        reviewDueOn: '2027-01-15',
        source: 'Procedimiento interno',
        warningDays: 30,
      }),
    ).toContainEqual(expect.objectContaining({ field: 'review_due_on' }));
    expect(
      validateEvidenceVigency({
        validFrom: null,
        validUntil: null,
        reviewDueOn: '2027-01-15',
        source: '   ',
        warningDays: 30,
      }),
    ).toContainEqual(expect.objectContaining({ field: 'validity_source' }));
  });

  it('accepts no deadline and accepts either deadline independently', () => {
    const base = {
      validFrom: null,
      source: 'Documento aprobado',
      warningDays: 30,
    };

    expect(
      validateEvidenceVigency({
        ...base,
        validUntil: null,
        reviewDueOn: null,
        source: null,
      }),
    ).toEqual([]);
    expect(
      validateEvidenceVigency({
        ...base,
        validUntil: '2027-01-31',
        reviewDueOn: null,
      }),
    ).toEqual([]);
    expect(
      validateEvidenceVigency({
        ...base,
        validUntil: null,
        reviewDueOn: '2027-01-31',
      }),
    ).toEqual([]);
  });

  it('rejects only an expiration before its configured start date', () => {
    const configuration = {
      validFrom: '2027-01-15',
      validUntil: '2027-01-14',
      reviewDueOn: null,
      source: 'Documento aprobado',
      warningDays: 30,
    };

    expect(validateEvidenceVigency(configuration)).toContainEqual(
      expect.objectContaining({ field: 'valid_until' }),
    );
    expect(
      validateEvidenceVigency({ ...configuration, validUntil: '2027-01-15' }),
    ).not.toContainEqual(expect.objectContaining({ field: 'valid_until' }));
    expect(
      validateEvidenceVigency({ ...configuration, validFrom: null }),
    ).not.toContainEqual(expect.objectContaining({ field: 'valid_until' }));
    expect(
      validateEvidenceVigency({ ...configuration, validUntil: null }),
    ).not.toContainEqual(expect.objectContaining({ field: 'valid_until' }));
  });

  it('summarizes each document once for a standard', () => {
    expect(
      summarizeEvidenceVigencies(
        [
          {
            documentId: 'one',
            validUntil: '2026-12-18',
            reviewDueOn: null,
            warningDays: 30,
          },
          {
            documentId: 'one',
            validUntil: '2026-12-18',
            reviewDueOn: null,
            warningDays: 30,
          },
          {
            documentId: 'two',
            validUntil: null,
            reviewDueOn: '2027-01-05',
            warningDays: 30,
          },
          {
            documentId: 'three',
            validUntil: null,
            reviewDueOn: null,
            warningDays: 30,
          },
        ],
        '2026-12-19',
      ),
    ).toEqual({
      overdueCount: 1,
      dueSoonCount: 1,
      withoutExpiryCount: 1,
      nearestDueOn: '2026-12-18',
    });
  });

  it('returns an empty summary when the standard has no linked evidence', () => {
    expect(summarizeEvidenceVigencies([], '2026-12-19')).toEqual({
      overdueCount: 0,
      dueSoonCount: 0,
      withoutExpiryCount: 0,
      nearestDueOn: null,
    });
  });

  it('keeps the only linked due date as the nearest deadline', () => {
    expect(
      summarizeEvidenceVigencies(
        [
          {
            documentId: 'only',
            validUntil: '2027-01-31',
            reviewDueOn: null,
            warningDays: 30,
          },
        ],
        '2026-12-19',
      ).nearestDueOn,
    ).toBe('2027-01-31');
  });
});
