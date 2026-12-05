import { ValidationException } from '@common/exceptions/validation.exception';
import { extname } from 'node:path';
import { EvidenceFile } from '../types/evidence.types';

export const MAX_EVIDENCE_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const FILE_TYPES = {
  'application/pdf': {
    extension: '.pdf',
    signature: [0x25, 0x50, 0x44, 0x46, 0x2d],
  },
  'image/jpeg': {
    extension: '.jpg',
    alternateExtension: '.jpeg',
    signature: [0xff, 0xd8, 0xff],
  },
  'image/png': {
    extension: '.png',
    signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
} as const;

export type AllowedEvidenceMimeType = keyof typeof FILE_TYPES;

export function validateEvidenceFile(
  file: EvidenceFile,
): AllowedEvidenceMimeType {
  const definition = FILE_TYPES[file.mimetype as AllowedEvidenceMimeType];
  const extension = extname(file.originalname).toLowerCase();
  const extensionMatches =
    definition &&
    (extension === definition.extension ||
      ('alternateExtension' in definition &&
        extension === definition.alternateExtension));
  const signatureMatches =
    definition &&
    file.buffer.length >= definition.signature.length &&
    definition.signature.every((byte, index) => file.buffer[index] === byte);

  if (!definition || !extensionMatches || !signatureMatches) {
    throw new ValidationException([
      {
        field: 'file',
        message:
          'Adjunta un archivo PDF, JPG o PNG válido y sin extensión alterada.',
      },
    ]);
  }
  if (file.size > MAX_EVIDENCE_FILE_SIZE_BYTES) {
    throw new ValidationException([
      { field: 'file', message: 'El archivo no puede superar 10 MB.' },
    ]);
  }
  return file.mimetype as AllowedEvidenceMimeType;
}

export function extensionForEvidenceMime(
  mimeType: AllowedEvidenceMimeType,
): string {
  return FILE_TYPES[mimeType].extension.slice(1);
}
