import { AppConfigService } from './app.config';

describe('AppConfigService', () => {
  const originalJwtExpiresIn = process.env['JWT_EXPIRES_IN'];

  afterEach(() => {
    if (originalJwtExpiresIn === undefined) {
      delete process.env['JWT_EXPIRES_IN'];
    } else {
      process.env['JWT_EXPIRES_IN'] = originalJwtExpiresIn;
    }
  });

  it('returns a numeric JWT lifetime', () => {
    process.env['JWT_EXPIRES_IN'] = '86400';
    const config = new AppConfigService();

    expect(config.jwtExpiresIn()).toBe(86400);
  });

  it('rejects a placeholder JWT lifetime before login', () => {
    process.env['JWT_EXPIRES_IN'] = 'expires_in_seconds';
    const config = new AppConfigService();

    expect(() => config.jwtExpiresIn()).toThrow(
      'JWT_EXPIRES_IN" must be a valid number',
    );
  });
});
