export enum EmergencyPlanStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  SUPERSEDED = 'superseded',
}

export enum EmergencyPlanComponentState {
  INCLUDED = 'included',
  MISSING = 'missing',
  LINKED = 'linked',
}

export enum EmergencyPlanDisseminationMethod {
  INDUCTION = 'induction',
  TRAINING = 'training',
  BRIEFING = 'briefing',
  DIGITAL = 'digital',
  PHYSICAL = 'physical',
  OTHER = 'other',
}

export enum EmergencyPlanNextAction {
  CREATE_PLAN = 'create_plan',
  UPLOAD_DOCUMENT = 'upload_document',
  REVIEW_CONTENT = 'review_content',
  DEFINE_COVERAGE = 'define_coverage',
  PUBLISH_PLAN = 'publish_plan',
  REGISTER_DISSEMINATION = 'register_dissemination',
  COVER_PENDING_PEOPLE = 'cover_pending_people',
  CURRENT = 'current',
}

export interface EmergencyPlanWorkflowInput {
  hasPlan: boolean;
  hasDocument: boolean;
  reviewedComponentCount: number;
  coverageCount: number;
  isPublished: boolean;
  disseminationCount: number;
  pendingPeopleCount: number;
}

export interface EmergencyPlanComponentDefinition {
  code: number;
  title: string;
}

export interface EmergencyPlanCoverageSnapshot {
  key: string;
  workCenterId: string;
  workCenterName: string;
  shiftName: string;
  startsAt: string;
  endsAt: string;
}

export interface EmergencyPlanComponentSnapshot {
  code: number;
  title: string;
  state: EmergencyPlanComponentState;
  documentReference: string | null;
  supportReference: string | null;
  notes: string | null;
}

export interface EmergencyPlanDisseminationCoverageSnapshot {
  key: string;
  workCenterId: string;
  workCenterName: string;
  shiftName: string;
  employeeTarget: number;
  employeeReached: number;
  contractorTarget: number;
  contractorReached: number;
}

export interface EmergencyPlanAttendeeSnapshot {
  employeeId: string;
  name: string;
  documentNumber: string;
  workerType: 'employee' | 'contractor';
  workCenterId: string;
  workCenterName: string;
  coverageKey: string;
}
