import { periodsOverlap } from './high-risk-pension-period-policy';

describe('periodsOverlap', () => {
  it('treats inclusive boundaries as overlapping', () => {
    expect(
      periodsOverlap(
        { startDate: '2026-01-01', endDate: '2026-03-31' },
        { startDate: '2026-03-31', endDate: '2026-04-30' },
      ),
    ).toBe(true);
  });

  it('allows consecutive non-overlapping periods', () => {
    expect(
      periodsOverlap(
        { startDate: '2026-01-01', endDate: '2026-03-30' },
        { startDate: '2026-03-31', endDate: null },
      ),
    ).toBe(false);
  });
});
