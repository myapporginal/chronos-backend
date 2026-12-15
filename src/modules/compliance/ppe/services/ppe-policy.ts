import {
  PpeNextAction,
  PpeReplacementReason,
  type PpeReplacementRule,
  type PpeWorkflowInput,
} from '../ppe.types';

export function validatePpeReplacementRule(rule: PpeReplacementRule): string[] {
  const errors: string[] = [];
  const intervals = [
    rule.manufacturerIntervalDays,
    rule.inspectionIntervalDays,
  ].filter((value): value is number => value !== null);
  if (intervals.some((value) => !Number.isInteger(value) || value < 1)) {
    errors.push(
      'Los intervalos de reposición deben ser días enteros mayores que cero.',
    );
  }
  if (
    intervals.length === 0 &&
    !rule.replaceOnDamage &&
    !rule.replaceOnLoss &&
    !rule.replaceOnConditionChange
  ) {
    errors.push('Define al menos una regla de reposición para el elemento.');
  }
  return errors;
}

export function calculatePpeDueDates(
  deliveredOn: string,
  rule: PpeReplacementRule,
): {
  manufacturerDueOn: string | null;
  inspectionDueOn: string | null;
  nextDueOn: string | null;
} {
  const manufacturerDueOn = addDays(deliveredOn, rule.manufacturerIntervalDays);
  const inspectionDueOn = addDays(deliveredOn, rule.inspectionIntervalDays);
  const dueDates = [manufacturerDueOn, inspectionDueOn]
    .filter((value): value is string => value !== null)
    .sort();
  return {
    manufacturerDueOn,
    inspectionDueOn,
    nextDueOn: dueDates.length ? dueDates[0] : null,
  };
}

export function validatePpeReplacementReason(
  reason: PpeReplacementReason,
  rule: PpeReplacementRule,
): string[] {
  const enabled = {
    [PpeReplacementReason.MANUFACTURER]: rule.manufacturerIntervalDays !== null,
    [PpeReplacementReason.INSPECTION]: rule.inspectionIntervalDays !== null,
    [PpeReplacementReason.DAMAGE]: rule.replaceOnDamage,
    [PpeReplacementReason.LOSS]: rule.replaceOnLoss,
    [PpeReplacementReason.CONDITION_CHANGE]: rule.replaceOnConditionChange,
  }[reason];
  if (enabled) return [];
  const labels: Record<PpeReplacementReason, string> = {
    [PpeReplacementReason.MANUFACTURER]: 'indicación del fabricante',
    [PpeReplacementReason.INSPECTION]: 'resultado de inspección',
    [PpeReplacementReason.DAMAGE]: 'daño',
    [PpeReplacementReason.LOSS]: 'pérdida',
    [PpeReplacementReason.CONDITION_CHANGE]: 'cambio de condición',
  };
  return [
    `La regla del elemento no contempla reposición por ${labels[reason]}.`,
  ];
}

export function evaluatePpeWorkflow(input: PpeWorkflowInput): PpeNextAction {
  if (input.activeItemCount === 0) return PpeNextAction.REGISTER_ITEM;
  if (input.activeMatrixEntryCount === 0) return PpeNextAction.DEFINE_MATRIX;
  if (input.overdueReplacementCount > 0) {
    return PpeNextAction.MANAGE_REPLACEMENT;
  }
  if (input.uncoveredWorkerCount > 0) return PpeNextAction.DELIVER_PPE;
  return PpeNextAction.CURRENT;
}

function addDays(value: string, days: number | null): string | null {
  if (days === null) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
