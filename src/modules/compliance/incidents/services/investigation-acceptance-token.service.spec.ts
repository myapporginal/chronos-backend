import { InvestigationAcceptanceTokenService } from './investigation-acceptance-token.service';

describe('InvestigationAcceptanceTokenService', () => {
  const service = new InvestigationAcceptanceTokenService();

  it('stores only a SHA-256 hash and expires the link after seven days', () => {
    const now = new Date('2026-12-05T12:00:00.000Z');
    const generated = service.generate(now);

    expect(generated.token).toHaveLength(64);
    expect(generated.tokenHash).toHaveLength(64);
    expect(generated.tokenHash).not.toBe(generated.token);
    expect(service.hash(generated.token)).toBe(generated.tokenHash);
    expect(generated.expiresAt.toISOString()).toBe('2026-12-12T12:00:00.000Z');
  });

  it('allows a token once and only before expiration', () => {
    const now = new Date('2026-12-05T12:00:00.000Z');
    const expiresAt = new Date('2026-12-12T12:00:00.000Z');

    expect(service.isUsable(expiresAt, null, now)).toBe(true);
    expect(service.isUsable(expiresAt, now, now)).toBe(false);
    expect(service.isUsable(now, null, now)).toBe(false);
  });
});
