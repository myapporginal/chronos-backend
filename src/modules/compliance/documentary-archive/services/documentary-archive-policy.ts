import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';

export enum ArchiveCategory {
  SST_POLICY = 'sst_policy',
  HAZARD_MANAGEMENT = 'hazard_management',
  MEDICAL_CONCEPTS = 'medical_concepts',
  EMERGENCY_PREPAREDNESS = 'emergency_preparedness',
  COPASST = 'copasst',
  SOCIAL_SECURITY = 'social_security',
  COMMUNICATIONS = 'communications',
  OTHER = 'other',
}

export enum RetentionTrigger {
  DOCUMENT_DATE = 'document_date',
  VALIDITY_END = 'validity_end',
  EMPLOYMENT_END = 'employment_end',
}

export interface ArchiveCategoryDefinition {
  category: ArchiveCategory;
  label: string;
  description: string;
  legalMinimumYears: number;
  requiredTrigger: RetentionTrigger | null;
}

export interface ArchiveValidationError {
  field: string;
  message: string;
}

export const ARCHIVE_CATEGORY_DEFINITIONS: readonly ArchiveCategoryDefinition[] =
  [
    {
      category: ArchiveCategory.SST_POLICY,
      label: 'Política de SST',
      description: 'Versiones publicadas, revisiones y soportes de vigencia.',
      legalMinimumYears: 0,
      requiredTrigger: null,
    },
    {
      category: ArchiveCategory.HAZARD_MANAGEMENT,
      label: 'Peligros y controles',
      description: 'Matrices, valoraciones y evidencias de control de riesgos.',
      legalMinimumYears: 0,
      requiredTrigger: null,
    },
    {
      category: ArchiveCategory.MEDICAL_CONCEPTS,
      label: 'Conceptos médicos',
      description:
        'Metadatos restringidos de conceptos y evaluaciones ocupacionales.',
      legalMinimumYears: 20,
      requiredTrigger: RetentionTrigger.EMPLOYMENT_END,
    },
    {
      category: ArchiveCategory.EMERGENCY_PREPAREDNESS,
      label: 'Preparación ante emergencias',
      description:
        'Planes, divulgaciones y soportes de preparación y respuesta.',
      legalMinimumYears: 0,
      requiredTrigger: null,
    },
    {
      category: ArchiveCategory.COPASST,
      label: 'COPASST',
      description:
        'Conformación, reuniones, formación, informes y compromisos.',
      legalMinimumYears: 0,
      requiredTrigger: null,
    },
    {
      category: ArchiveCategory.SOCIAL_SECURITY,
      label: 'Afiliaciones y aportes',
      description:
        'Soportes de afiliación y pago al Sistema de Seguridad Social Integral.',
      legalMinimumYears: 0,
      requiredTrigger: null,
    },
    {
      category: ArchiveCategory.COMMUNICATIONS,
      label: 'Comunicaciones',
      description: 'Divulgaciones y comunicaciones verificables del SG-SST.',
      legalMinimumYears: 0,
      requiredTrigger: null,
    },
  ] as const;

export const OTHER_ARCHIVE_CATEGORY: ArchiveCategoryDefinition = {
  category: ArchiveCategory.OTHER,
  label: 'Otros documentos del SG-SST',
  description:
    'Soportes que no pertenecen a una categoría obligatoria de cobertura.',
  legalMinimumYears: 0,
  requiredTrigger: null,
};

export const ALL_ARCHIVE_CATEGORY_DEFINITIONS: readonly ArchiveCategoryDefinition[] =
  [...ARCHIVE_CATEGORY_DEFINITIONS, OTHER_ARCHIVE_CATEGORY];

export function archiveCategoryDefinition(
  category: ArchiveCategory,
): ArchiveCategoryDefinition {
  return (
    ARCHIVE_CATEGORY_DEFINITIONS.find((item) => item.category === category) ??
    OTHER_ARCHIVE_CATEGORY
  );
}

export function validateRetentionPolicy(input: {
  category: ArchiveCategory;
  retentionYears: number;
  trigger: RetentionTrigger;
}): ArchiveValidationError[] {
  const definition = archiveCategoryDefinition(input.category);
  const errors: ArchiveValidationError[] = [];
  if (
    !Number.isInteger(input.retentionYears) ||
    input.retentionYears < Math.max(1, definition.legalMinimumYears) ||
    input.retentionYears > 100
  ) {
    errors.push({
      field: 'retention_years',
      message:
        definition.legalMinimumYears > 0
          ? `La retención de ${definition.label} no puede ser inferior a ${definition.legalMinimumYears} años.`
          : 'La retención debe estar entre 1 y 100 años.',
    });
  }
  if (
    definition.requiredTrigger !== null &&
    input.trigger !== definition.requiredTrigger
  ) {
    errors.push({
      field: 'trigger',
      message:
        'Para esta categoría el término se cuenta desde la terminación de la relación laboral.',
    });
  }
  return errors;
}

export function validateDocumentRetention(
  inheritedYears: number,
  overrideYears: number | null,
  extensionReason: string | null,
): ArchiveValidationError[] {
  if (overrideYears === null) return [];
  if (
    !Number.isInteger(overrideYears) ||
    overrideYears < inheritedYears ||
    overrideYears > 100
  ) {
    return [
      {
        field: 'retention_years_override',
        message: `La extensión no puede reducir la retención heredada de ${inheritedYears} años.`,
      },
    ];
  }
  if (overrideYears > inheritedYears && !extensionReason?.trim()) {
    return [
      {
        field: 'extension_reason',
        message:
          'Explica por qué este documento requiere una conservación más larga.',
      },
    ];
  }
  return [];
}

export function calculateRetentionUntil(
  triggerDate: string | null,
  retentionYears: number,
): string | null {
  if (!triggerDate) return null;
  const date = new Date(`${triggerDate}T12:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() + retentionYears);
  return date.toISOString().slice(0, 10);
}

export function resolveArchiveCategory(input: {
  sensitivity: EvidenceSensitivity;
  targetTypes: EvidenceTargetType[];
  standardCodes: string[];
}): ArchiveCategory {
  if (
    input.sensitivity === EvidenceSensitivity.MEDICAL ||
    input.targetTypes.includes(EvidenceTargetType.MEDICAL_EVALUATION) ||
    input.standardCodes.some((code) => code === 'ART9-12' || code === 'ART9-13')
  ) {
    return ArchiveCategory.MEDICAL_CONCEPTS;
  }
  if (input.targetTypes.includes(EvidenceTargetType.SST_POLICY_DISSEMINATION)) {
    return ArchiveCategory.COMMUNICATIONS;
  }
  if (
    input.targetTypes.includes(EvidenceTargetType.SST_POLICY_VERSION) ||
    input.standardCodes.includes('ART9-07')
  ) {
    return ArchiveCategory.SST_POLICY;
  }
  if (
    input.targetTypes.includes(EvidenceTargetType.RISK_MATRIX_ARL) ||
    input.targetTypes.includes(EvidenceTargetType.CONTROL_MEASURE) ||
    input.standardCodes.includes('ART9-16')
  ) {
    return ArchiveCategory.HAZARD_MANAGEMENT;
  }
  if (
    input.targetTypes.includes(EvidenceTargetType.COPASST_PERIOD) ||
    input.targetTypes.includes(EvidenceTargetType.COPASST_COMMITMENT) ||
    input.standardCodes.includes('ART9-04')
  ) {
    return ArchiveCategory.COPASST;
  }
  if (
    input.targetTypes.includes(EvidenceTargetType.SOCIAL_SECURITY_PAYROLL) ||
    input.standardCodes.includes('ART9-03')
  ) {
    return ArchiveCategory.SOCIAL_SECURITY;
  }
  if (
    input.standardCodes.includes('ART9-19') ||
    input.standardCodes.includes('ART9-20')
  ) {
    return ArchiveCategory.EMERGENCY_PREPAREDNESS;
  }
  return ArchiveCategory.OTHER;
}
