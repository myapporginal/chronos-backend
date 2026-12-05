import { CopasstVotingTokenService } from './copasst-voting-token.service';

describe('CopasstVotingTokenService', () => {
  const service = new CopasstVotingTokenService();

  it('stores only a stable hash of the voter link token', () => {
    const generated = service.generate(new Date('2026-12-05T12:00:00Z'));
    expect(generated.token).toMatch(/^[a-f0-9]{64}$/);
    expect(generated.tokenHash).toHaveLength(64);
    expect(generated.tokenHash).not.toBe(generated.token);
    expect(service.hash(generated.token)).toBe(generated.tokenHash);
  });
});
