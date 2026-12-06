import { ResourceAllocationSnapshotService } from './resource-allocation-snapshot.service';
import { ResourceType } from '../resource-allocation.types';

describe('ResourceAllocationSnapshotService', () => {
  const service = new ResourceAllocationSnapshotService();

  it('builds a stable snapshot ordered by item id', () => {
    const input = {
      allocationId: 'allocation-id',
      companyId: 'company-id',
      year: 2026,
      version: 2,
      items: [item('b', 2_000_000, 500_000), item('a', 1_000_000, 100_000)],
    };

    const snapshot = service.build(input);

    expect(snapshot.items.map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(snapshot.totals).toEqual({
      plannedAmount: 3_000_000,
      executedAmount: 600_000,
    });
    expect(service.hash(snapshot)).toHaveLength(64);
    expect(service.hash(snapshot)).toBe(service.hash(service.build(input)));
  });
});

function item(id: string, plannedAmount: number, executedAmount: number) {
  return {
    id,
    resourceType: ResourceType.FINANCIAL,
    category: `Rubro ${id}`,
    description: `Descripción ${id}`,
    fundingSource: 'Recursos propios',
    plannedAmount,
    executedAmount,
    responsibleEmployeeId: null,
    responsibleName: 'Responsable SST',
    annualPlanActivityId: null,
    annualPlanActivityTitle: null,
  };
}
