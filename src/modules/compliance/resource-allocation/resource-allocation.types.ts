export enum ResourceAllocationStatus {
  DRAFT = 'draft',
  APPROVED = 'approved',
}

export enum ResourceType {
  FINANCIAL = 'financial',
  HUMAN = 'human',
  TECHNICAL = 'technical',
  PHYSICAL = 'physical',
  OTHER = 'other',
}

export const RESOURCE_ALLOCATION_DECLARATION_VERSION =
  'resource-allocation-approval-v1';
export const RESOURCE_ALLOCATION_DECLARATION_TEXT =
  'Confirmo que revisé la asignación de recursos de esta vigencia y acepto que esta constancia quede vinculada a la versión y al hash mostrados.';

export interface ResourceAllocationSnapshotItem {
  id: string;
  resourceType: string;
  category: string;
  description: string;
  fundingSource: string;
  plannedAmount: number;
  executedAmount: number;
  responsibleEmployeeId: string | null;
  responsibleName: string;
  annualPlanActivityId: string | null;
  annualPlanActivityTitle: string | null;
}

export interface ResourceAllocationSnapshot {
  allocationId: string;
  companyId: string;
  year: number;
  version: number;
  items: ResourceAllocationSnapshotItem[];
  totals: {
    plannedAmount: number;
    executedAmount: number;
  };
}
