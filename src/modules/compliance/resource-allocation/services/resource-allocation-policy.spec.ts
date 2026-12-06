import {
  evaluateResourceAllocation,
  validateResourceAllocationItem,
} from './resource-allocation-policy';

describe('resource allocation policy', () => {
  it('calculates assigned, executed and available amounts without hiding overspend', () => {
    expect(
      evaluateResourceAllocation(
        [
          { plannedAmount: 8_000_000, executedAmount: 3_000_000 },
          { plannedAmount: 2_000_000, executedAmount: 8_000_000 },
        ],
        false,
      ),
    ).toEqual({
      itemCount: 2,
      plannedTotal: 10_000_000,
      executedTotal: 11_000_000,
      availableTotal: -1_000_000,
      executionPercentage: 110,
      preparation: 'in_progress',
      hasOverspend: true,
    });
  });

  it('is ready for review only when a version with at least one item is approved', () => {
    expect(evaluateResourceAllocation([], false).preparation).toBe(
      'not_started',
    );
    expect(
      evaluateResourceAllocation(
        [{ plannedAmount: 1, executedAmount: 0 }],
        false,
      ).preparation,
    ).toBe('in_progress');
    expect(
      evaluateResourceAllocation(
        [{ plannedAmount: 1, executedAmount: 0 }],
        true,
      ).preparation,
    ).toBe('ready_for_review');
  });

  it('rejects non-positive assignments and negative execution', () => {
    expect(
      validateResourceAllocationItem({ plannedAmount: 0, executedAmount: -1 }),
    ).toEqual([
      {
        field: 'planned_amount',
        message: 'El monto asignado debe ser mayor que cero.',
      },
      {
        field: 'executed_amount',
        message: 'El monto ejecutado no puede ser negativo.',
      },
    ]);
  });
});
