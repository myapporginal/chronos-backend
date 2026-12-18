import {
  BrigadeCoverageGap,
  BrigadeCoverageRequirementSnapshot,
  BrigadeMemberSnapshot,
  BrigadeMemberStatus,
  BrigadeWorkflowInput,
  EmergencyBrigadeNextAction,
} from '../emergency-brigade.types';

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
      operationalMemberKeys.has(key),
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
