import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';

@Injectable()
export class AnnualPlanSnapshotService {
  hash(snapshot: unknown): string {
    return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  }
}
