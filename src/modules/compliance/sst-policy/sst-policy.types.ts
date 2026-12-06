export enum PolicySourceType {
  AUTHORED = 'authored',
  IMPORTED = 'imported',
}

export enum PolicyVersionStatus {
  DRAFT = 'draft',
  PENDING_APPROVAL = 'pending_approval',
  PUBLISHED = 'published',
  SUPERSEDED = 'superseded',
}

export enum DisseminationAudience {
  COPASST_OR_VIGIA = 'copasst_or_vigia',
  ORGANIZATION = 'organization',
}

export enum DisseminationMethod {
  EMAIL = 'email',
  INTRANET = 'intranet',
  PHYSICAL_POSTING = 'physical_posting',
  MEETING = 'meeting',
  INDUCTION = 'induction',
  TRAINING = 'training',
  OTHER = 'other',
}

export enum PolicyReviewOutcome {
  UNCHANGED = 'unchanged',
  UPDATE_REQUIRED = 'update_required',
}

export const SST_POLICY_DECLARATION_VERSION = 'sst-policy-publication-v1';
export const SST_POLICY_DECLARATION_TEXT =
  'Confirmo que revisé esta versión y su PDF fechado y firmado. Autorizo su publicación y acepto que esta constancia quede vinculada al contenido y al hash mostrados.';

export interface PolicyDraftInput {
  sourceType: PolicySourceType;
  title: string;
  body?: string | null;
  effectiveDate: string;
  companySpecificConfirmed: boolean;
  scopeConfirmed: boolean;
  hazardControlConfirmed: boolean;
  workerProtectionConfirmed: boolean;
  legalComplianceConfirmed: boolean;
}

export interface DisseminationCoverageInput {
  employeeTarget: number;
  employeeReached: number;
  contractorTarget: number;
  contractorReached: number;
}

export interface PolicyValidationError {
  field: string;
  message: string;
}

export interface PolicyPublicationSnapshot {
  policyVersionId: string;
  companyId: string;
  version: number;
  sourceType: PolicySourceType;
  title: string;
  body: string | null;
  effectiveDate: string;
  confirmations: {
    companySpecific: boolean;
    scope: boolean;
    hazardControl: boolean;
    workerProtection: boolean;
    legalCompliance: boolean;
  };
  signedEvidence: {
    documentId: string;
    versionId: string;
    contentHash: string;
  };
}
