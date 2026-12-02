import { TrainingAttendanceTokenService } from './training-attendance-token.service';

describe('TrainingAttendanceTokenService', () => {
  const service = new TrainingAttendanceTokenService();

  it('returns a hash instead of storing the raw token', () => {
    const scheduledAt = new Date('2026-12-10T14:00:00.000Z');
    const generated = service.generate(scheduledAt);

    expect(generated.token).toHaveLength(64);
    expect(generated.tokenHash).toHaveLength(64);
    expect(generated.tokenHash).not.toBe(generated.token);
    expect(service.hash(generated.token)).toBe(generated.tokenHash);
    expect(generated.expiresAt).toEqual(new Date('2026-12-17T14:00:00.000Z'));
  });

  it('opens confirmation thirty minutes before the scheduled start', () => {
    const scheduledAt = new Date('2026-12-10T14:00:00.000Z');
    const expiresAt = new Date('2026-12-17T14:00:00.000Z');

    expect(
      service.canConfirm(
        scheduledAt,
        expiresAt,
        null,
        new Date('2026-12-10T13:29:59.000Z'),
      ),
    ).toBe(false);
    expect(
      service.canConfirm(
        scheduledAt,
        expiresAt,
        null,
        new Date('2026-12-10T13:30:00.000Z'),
      ),
    ).toBe(true);
    expect(
      service.canConfirm(
        scheduledAt,
        expiresAt,
        new Date('2026-12-10T12:00:00.000Z'),
        new Date('2026-12-10T14:00:00.000Z'),
      ),
    ).toBe(false);
  });
});
