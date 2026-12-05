import { CoexistenceVotingTokenService } from './coexistence-voting-token.service';

describe('CoexistenceVotingTokenService', () => {
  const service = new CoexistenceVotingTokenService();

  it('creates an opaque token and stores only its SHA-256 hash', () => {
    const generated = service.generate();

    expect(generated.token).toMatch(/^[a-f0-9]{64}$/);
    expect(generated.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(generated.tokenHash).not.toBe(generated.token);
    expect(service.hash(generated.token)).toBe(generated.tokenHash);
  });
});
