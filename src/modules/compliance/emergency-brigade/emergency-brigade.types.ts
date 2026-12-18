export enum EmergencyBrigadeStatus {
  DRAFT = 'draft',
  FORMALIZED = 'formalized',
  SUPERSEDED = 'superseded',
}

export enum BrigadeCapability {
  FIRST_AID = 'first_aid',
  EVACUATION = 'evacuation',
  FIRE_CONTROL = 'fire_control',
  OTHER = 'other',
}

export enum BrigadeMemberStatus {
  DESIGNATED = 'designated',
  ACTIVE = 'active',
  RETIRED = 'retired',
}

export enum BrigadeReadinessState {
  READY = 'ready',
  EXPIRING_SOON = 'expiring_soon',
  GAPS = 'gaps',
}

export type BrigadeMissingEvidence =
  | 'training'
  | 'evaluation'
  | 'individual_equipment'
  | 'collective_equipment';

export interface BrigadeOperationalRequirementSnapshot {
  requirementKey: string;
  trainingId: string;
  trainingValidityDays: number;
  individualPpeItemIds: string[];
  collectiveAssetIds: string[];
}

export enum EmergencyBrigadeNextAction {
  PUBLISH_PLAN = 'publish_plan',
  CREATE_VERSION = 'create_version',
  DEFINE_COVERAGE = 'define_coverage',
  ADD_MEMBERS = 'add_members',
  UPLOAD_DOCUMENT = 'upload_document',
  FORMALIZE = 'formalize',
  LINK_EVIDENCE = 'link_evidence',
  READY_TO_REVIEW = 'ready_to_review',
}

export interface BrigadeCoverageRequirementSnapshot {
  key: string;
  workCenterId: string;
  workCenterName: string;
  shiftName: string;
  startsAt: string;
  endsAt: string;
  capability: BrigadeCapability;
  capabilityLabel: string;
  requiredCount: number;
}

export interface BrigadeMemberSnapshot {
  key: string;
  employeeId: string;
  employeeName: string;
  documentNumber: string;
  workCenterId: string;
  workCenterName: string;
  shiftName: string;
  roleName: string;
  capabilities: BrigadeCapability[];
  status: BrigadeMemberStatus;
  effectiveFrom: string;
  effectiveUntil: string | null;
  changeReason: string;
  supportReference: string | null;
}

export interface BrigadeCoverageGap {
  requirementKey: string;
  requiredCount: number;
  assignedCount: number;
  operationalCount: number;
  assignedGap: number;
  operationalGap: number;
}

export interface BrigadeWorkflowInput {
  hasVersion: boolean;
  requirementCount: number;
  activeMemberCount: number;
  hasDocument: boolean;
  isFormalized: boolean;
  operationalGapCount: number;
}
