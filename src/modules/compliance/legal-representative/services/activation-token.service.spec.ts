import { ActivationTokenService } from './activation-token.service';

describe('ActivationTokenService', () => {
  const service = new ActivationTokenService();

  it('stores a deterministic hash instead of the raw activation token', () => {
    const generated = service.generate(new Date('2026-12-02T12:00:00.000Z'));

    expect(generated.token).toHaveLength(64);
    expect(generated.tokenHash).toHaveLength(64);
    expect(generated.tokenHash).not.toBe(generated.token);
    expect(service.hash(generated.token)).toBe(generated.tokenHash);
    expect(generated.expiresAt.toISOString()).toBe('2026-12-03T12:00:00.000Z');
  });

  it('rejects used and expired activations', () => {
    const now = new Date('2026-12-02T12:00:00.000Z');

    expect(
      service.isUsable(new Date('2026-12-02T12:01:00.000Z'), null, now),
    ).toBe(true);
    expect(
      service.isUsable(new Date('2026-12-02T11:59:59.000Z'), null, now),
    ).toBe(false);
    expect(
      service.isUsable(new Date('2026-12-02T12:01:00.000Z'), now, now),
    ).toBe(false);
  });
});
