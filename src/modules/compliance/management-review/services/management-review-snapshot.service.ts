import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { ManagementReviewSnapshot } from '../management-review.types';

@Injectable()
export class ManagementReviewSnapshotService {
  build(input: ManagementReviewSnapshot): ManagementReviewSnapshot {
    return {
      ...input,
      topics: input.topics
        .map((topic) => ({
          ...topic,
          sourceReferences: topic.sourceReferences.slice().sort(),
        }))
        .sort((left, right) => left.topicKey.localeCompare(right.topicKey)),
      decisions: input.decisions
        .slice()
        .sort((left, right) => left.id.localeCompare(right.id)),
    };
  }

  hash(snapshot: ManagementReviewSnapshot): string {
    return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  }
}
