import {
  addBusinessDays,
  addCalendarDays,
  isColombianHoliday,
} from './colombian-legal-calendar';

describe('Colombian legal calendar', () => {
  it('skips weekends and Colombian holidays when calculating report deadlines', () => {
    expect(addBusinessDays('2026-12-04', 2)).toBe('2026-12-09');
  });

  it('does not count a holiday used as the anchor date', () => {
    expect(addBusinessDays('2026-01-01', 2)).toBe('2026-01-05');
  });

  it('recognizes fixed and Easter-derived Colombian holidays', () => {
    expect(isColombianHoliday('2026-12-08')).toBe(true);
    expect(isColombianHoliday('2026-04-03')).toBe(true);
    expect(isColombianHoliday('2026-04-04')).toBe(false);
  });

  it('calculates investigation deadlines in calendar days', () => {
    expect(addCalendarDays('2026-12-04', 15)).toBe('2026-12-19');
  });
});
