import {
  BrigadeCoverageGap,
  BrigadeCoverageRequirementSnapshot,
  BrigadeMemberSnapshot,
  BrigadeMemberStatus,
  BrigadeMissingEvidence,
  BrigadeReadinessState,
  BrigadeWorkflowInput,
  EmergencyBrigadeNextAction,
} from '../emergency-brigade.types';

interface AssignmentReadinessInput {
  today: string;
  warningDays: number;
  requirement: {
    trainingId: string;
    trainingValidityDays: number;
    individualPpeItemIds: string[];
    collectiveAssetIds: string[];
  };
  training: {
    completedOn: string | null;
    attended: boolean;
    evaluationResult: 'pending' | 'passed' | 'failed';
  } | null;
  individualEquipment: Array<{
    itemId: string;
    status: 'active' | 'replaced' | 'damaged' | 'lost' | 'retired';
    dueOn: string | null;
  }>;
  collectiveEquipment: Array<{
    assetId: string;
    status: 'active' | 'out_of_service' | 'retired';
    maintenanceState: 'current' | 'due_soon' | 'overdue' | 'inactive' | null;
  }>;
}

export function brigadeAssignmentKey(
  memberKey: string,
  requirementKey: string,
): string {
  return `${memberKey}::${requirementKey}`;
}

type RequirementInput = Pick<
  BrigadeCoverageRequirementSnapshot,
  'key' | 'workCenterId' | 'shiftName' | 'capability' | 'requiredCount'
>;

type MemberInput = Pick<
  BrigadeMemberSnapshot,
  | 'key'
  | 'employeeId'
  | 'workCenterId'
  | 'shiftName'
  | 'capabilities'
  | 'status'
>;

export function evaluateBrigadeCoverage(
  requirements: readonly RequirementInput[],
  members: readonly MemberInput[],
  operationalMemberKeys: ReadonlySet<string>,
): BrigadeCoverageGap[] {
  return requirements.map((requirement) => {
    const assigned = members.filter(
      (member) =>
        member.status === BrigadeMemberStatus.ACTIVE &&
        member.workCenterId === requirement.workCenterId &&
        member.shiftName === requirement.shiftName &&
        member.capabilities.includes(requirement.capability),
    );
    const operationalCount = assigned.filter(({ key }) =>
      operationalMemberKeys.has(brigadeAssignmentKey(key, requirement.key)),
    ).length;
    return {
      requirementKey: requirement.key,
      requiredCount: requirement.requiredCount,
      assignedCount: assigned.length,
      operationalCount,
      assignedGap: Math.max(requirement.requiredCount - assigned.length, 0),
      operationalGap: Math.max(requirement.requiredCount - operationalCount, 0),
    };
  });
}

export function evaluateBrigadeAssignmentReadiness(
  input: AssignmentReadinessInput,
): {
  state: BrigadeReadinessState;
  missingEvidence: BrigadeMissingEvidence[];
  isOperational: boolean;
} {
  const missingEvidence: BrigadeMissingEvidence[] = [];
  const trainingExpiresOn = trainingExpiry(input);
  if (!hasCurrentTraining(input, trainingExpiresOn)) {
    missingEvidence.push('training');
  }
  if (input.training?.evaluationResult !== 'passed') {
    missingEvidence.push('evaluation');
  }
  if (!hasCurrentIndividualEquipment(input)) {
    missingEvidence.push('individual_equipment');
  }
  if (!hasCurrentCollectiveEquipment(input)) {
    missingEvidence.push('collective_equipment');
  }
  if (missingEvidence.length) {
    return {
      state: BrigadeReadinessState.GAPS,
      missingEvidence,
      isOperational: false,
    };
  }
  const state = hasExpiringEvidence(input, trainingExpiresOn)
    ? BrigadeReadinessState.EXPIRING_SOON
    : BrigadeReadinessState.READY;
  return { state, missingEvidence, isOperational: true };
}

function trainingExpiry(input: AssignmentReadinessInput): string | null {
  const completedOn = input.training?.completedOn;
  if (!completedOn) return null;
  return addDays(completedOn, input.requirement.trainingValidityDays);
}

function hasCurrentTraining(
  input: AssignmentReadinessInput,
  expiresOn: string | null,
): boolean {
  return Boolean(
    input.training?.attended && expiresOn && expiresOn >= input.today,
  );
}

function hasCurrentIndividualEquipment(input: AssignmentReadinessInput) {
  return input.requirement.individualPpeItemIds.every((itemId) =>
    input.individualEquipment.some(
      (item) =>
        item.itemId === itemId &&
        item.status === 'active' &&
        (!item.dueOn || item.dueOn >= input.today),
    ),
  );
}

function hasCurrentCollectiveEquipment(input: AssignmentReadinessInput) {
  return input.requirement.collectiveAssetIds.every((assetId) =>
    input.collectiveEquipment.some(
      (item) =>
        item.assetId === assetId &&
        item.status === 'active' &&
        (item.maintenanceState === 'current' ||
          item.maintenanceState === 'due_soon'),
    ),
  );
}

function hasExpiringEvidence(
  input: AssignmentReadinessInput,
  trainingExpiresOn: string | null,
) {
  const warningLimit = addDays(input.today, input.warningDays);
  if (trainingExpiresOn && trainingExpiresOn <= warningLimit) return true;
  if (
    input.individualEquipment.some(
      (item) => item.dueOn && item.dueOn <= warningLimit,
    )
  ) {
    return true;
  }
  return input.collectiveEquipment.some(
    ({ maintenanceState }) => maintenanceState === 'due_soon',
  );
}

function addDays(value: string, days: number): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function validateBrigadeFormalization(input: {
  hasPublishedPlan: boolean;
  hasDocument: boolean;
  requirementCount: number;
  activeMemberCount: number;
}): Array<{ field: string; message: string }> {
  const errors: Array<{ field: string; message: string }> = [];
  if (!input.hasPublishedPlan) {
    errors.push({
      field: 'plan_version_id',
      message: 'Vincula un plan de emergencias publicado.',
    });
  }
  if (!input.hasDocument) {
    errors.push({
      field: 'document',
      message: 'Adjunta el documento de conformación en PDF.',
    });
  }
  if (!input.requirementCount) {
    errors.push({
      field: 'coverage_requirements',
      message: 'Define al menos una cobertura requerida.',
    });
  }
  if (!input.activeMemberCount) {
    errors.push({
      field: 'members',
      message: 'Registra al menos un integrante activo.',
    });
  }
  return errors;
}

export function evaluateBrigadeWorkflow(
  input: BrigadeWorkflowInput,
): EmergencyBrigadeNextAction {
  if (!input.hasVersion) return EmergencyBrigadeNextAction.CREATE_VERSION;
  if (!input.requirementCount)
    return EmergencyBrigadeNextAction.DEFINE_COVERAGE;
  if (!input.activeMemberCount) return EmergencyBrigadeNextAction.ADD_MEMBERS;
  if (!input.hasDocument) return EmergencyBrigadeNextAction.UPLOAD_DOCUMENT;
  if (!input.isFormalized) return EmergencyBrigadeNextAction.FORMALIZE;
  if (input.operationalGapCount)
    return EmergencyBrigadeNextAction.LINK_EVIDENCE;
  return EmergencyBrigadeNextAction.READY_TO_REVIEW;
}
