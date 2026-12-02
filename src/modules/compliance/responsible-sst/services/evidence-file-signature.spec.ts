import { hasExpectedFileSignature } from './evidence-file-signature';

describe('hasExpectedFileSignature', () => {
  it('accepts the signature expected for each supported format', () => {
    expect(
      hasExpectedFileSignature('application/pdf', Buffer.from('%PDF-1.7')),
    ).toBe(true);
    expect(
      hasExpectedFileSignature(
        'image/jpeg',
        Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      ),
    ).toBe(true);
    expect(
      hasExpectedFileSignature(
        'image/png',
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe(true);
  });

  it('rejects a file whose content does not match its declared MIME type', () => {
    expect(
      hasExpectedFileSignature('application/pdf', Buffer.from('executable')),
    ).toBe(false);
  });
});
