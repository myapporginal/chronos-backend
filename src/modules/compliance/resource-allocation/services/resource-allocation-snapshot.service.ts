import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type {
  ResourceAllocationSnapshot,
  ResourceAllocationSnapshotItem,
} from '../resource-allocation.types';

interface SnapshotInput {
  allocationId: string;
  companyId: string;
  year: number;
  version: number;
  items: ResourceAllocationSnapshotItem[];
}

@Injectable()
export class ResourceAllocationSnapshotService {
  build(input: SnapshotInput): ResourceAllocationSnapshot {
    const items = input.items
      .slice()
      .sort((left, right) => left.id.localeCompare(right.id));
    return {
      allocationId: input.allocationId,
      companyId: input.companyId,
      year: input.year,
      version: input.version,
      items,
      totals: {
        plannedAmount: sum(items.map((item) => item.plannedAmount)),
        executedAmount: sum(items.map((item) => item.executedAmount)),
      },
    };
  }

  hash(snapshot: ResourceAllocationSnapshot): string {
    return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  }
}

function sum(values: readonly number[]): number {
  return (
    Math.round(values.reduce((total, value) => total + value, 0) * 100) / 100
  );
}
