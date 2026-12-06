import type { FieldError } from '@common/interfaces/api-response.interface';

export interface ResourceAllocationAmounts {
  plannedAmount: number;
  executedAmount: number;
}

export type ResourceAllocationPreparation =
  | 'not_started'
  | 'in_progress'
  | 'ready_for_review';

export function evaluateResourceAllocation(
  items: readonly ResourceAllocationAmounts[],
  approved: boolean,
) {
  const plannedTotal = sum(items.map((item) => item.plannedAmount));
  const executedTotal = sum(items.map((item) => item.executedAmount));

  return {
    itemCount: items.length,
    plannedTotal,
    executedTotal,
    availableTotal: plannedTotal - executedTotal,
    executionPercentage:
      plannedTotal === 0 ? 0 : Math.round((executedTotal / plannedTotal) * 100),
    preparation:
      items.length === 0
        ? ('not_started' as const)
        : approved
          ? ('ready_for_review' as const)
          : ('in_progress' as const),
    hasOverspend: executedTotal > plannedTotal,
  };
}

export function validateResourceAllocationItem(
  item: ResourceAllocationAmounts,
): FieldError[] {
  const errors: FieldError[] = [];
  if (!Number.isFinite(item.plannedAmount) || item.plannedAmount <= 0) {
    errors.push({
      field: 'planned_amount',
      message: 'El monto asignado debe ser mayor que cero.',
    });
  }
  if (!Number.isFinite(item.executedAmount) || item.executedAmount < 0) {
    errors.push({
      field: 'executed_amount',
      message: 'El monto ejecutado no puede ser negativo.',
    });
  }
  return errors;
}

function sum(values: readonly number[]): number {
  return (
    Math.round(values.reduce((total, value) => total + value, 0) * 100) / 100
  );
}
