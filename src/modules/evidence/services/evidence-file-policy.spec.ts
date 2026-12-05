import { ValidationException } from '@common/exceptions/validation.exception';
import { validateEvidenceFile } from './evidence-file-policy';

describe('validateEvidenceFile', () => {
  it('accepts PDF, JPG and PNG only when extension, MIME and signature agree', () => {
    expect(() =>
      validateEvidenceFile({
        originalname: 'support.PDF',
        mimetype: 'application/pdf',
        size: 8,
        buffer: Buffer.from('%PDF-1.7'),
      }),
    ).not.toThrow();
  });

  it('rejects a disguised executable', () => {
    expect(() =>
      validateEvidenceFile({
        originalname: 'support.pdf',
        mimetype: 'application/pdf',
        size: 5,
        buffer: Buffer.from('MZ...'),
      }),
    ).toThrow(ValidationException);
  });

  it('rejects files over 10 MB', () => {
    expect(() =>
      validateEvidenceFile({
        originalname: 'large.png',
        mimetype: 'image/png',
        size: 10 * 1024 * 1024 + 1,
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
      }),
    ).toThrow(ValidationException);
  });
});
