import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import {
  ARCHIVE_CATEGORY_DEFINITIONS,
  ArchiveCategory,
  RetentionTrigger,
  calculateRetentionUntil,
  resolveArchiveCategory,
  validateDocumentRetention,
  validateRetentionPolicy,
} from './documentary-archive-policy';

describe('documentary archive policy', () => {
  it('protects the twenty-year minimum and employment-end trigger for medical concepts', () => {
    expect(
      validateRetentionPolicy({
        category: ArchiveCategory.MEDICAL_CONCEPTS,
        retentionYears: 19,
        trigger: RetentionTrigger.DOCUMENT_DATE,
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'retention_years' }),
        expect.objectContaining({ field: 'trigger' }),
      ]),
    );
    expect(
      validateRetentionPolicy({
        category: ArchiveCategory.MEDICAL_CONCEPTS,
        retentionYears: 20,
        trigger: RetentionTrigger.EMPLOYMENT_END,
      }),
    ).toEqual([]);
  });

  it('does not allow a document extension to shorten the inherited policy', () => {
    expect(validateDocumentRetention(10, 8, 'Necesidad operativa')).toEqual([
      expect.objectContaining({ field: 'retention_years_override' }),
    ]);
    expect(validateDocumentRetention(10, 12, '')).toEqual([
      expect.objectContaining({ field: 'extension_reason' }),
    ]);
    expect(
      validateDocumentRetention(10, 12, 'Investigación aún abierta'),
    ).toEqual([]);
  });

  it('calculates the review date from the recorded trigger without losing month and day', () => {
    expect(calculateRetentionUntil('2026-05-14', 20)).toBe('2046-05-14');
    expect(calculateRetentionUntil(null, 20)).toBeNull();
  });

  it('suggests a category from the original domain without duplicating the file', () => {
    expect(
      resolveArchiveCategory({
        sensitivity: EvidenceSensitivity.MEDICAL,
        targetTypes: [EvidenceTargetType.MEDICAL_EVALUATION],
        standardCodes: ['ART9-12'],
      }),
    ).toBe(ArchiveCategory.MEDICAL_CONCEPTS);
    expect(
      resolveArchiveCategory({
        sensitivity: EvidenceSensitivity.INTERNAL,
        targetTypes: [EvidenceTargetType.SST_POLICY_DISSEMINATION],
        standardCodes: ['ART9-07'],
      }),
    ).toBe(ArchiveCategory.COMMUNICATIONS);
    expect(
      resolveArchiveCategory({
        sensitivity: EvidenceSensitivity.RESTRICTED,
        targetTypes: [EvidenceTargetType.RISK_MATRIX_ARL],
        standardCodes: ['ART9-16'],
      }),
    ).toBe(ArchiveCategory.HAZARD_MANAGEMENT);
  });

  it('keeps the seven required coverage categories in one canonical definition', () => {
    expect(ARCHIVE_CATEGORY_DEFINITIONS).toHaveLength(7);
    expect(
      new Set(ARCHIVE_CATEGORY_DEFINITIONS.map((item) => item.category)).size,
    ).toBe(7);
  });
});
