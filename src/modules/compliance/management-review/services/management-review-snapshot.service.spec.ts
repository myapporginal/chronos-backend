import {
  ManagementReviewDecisionType,
  ManagementReviewTopicStatus,
} from '../management-review.types';
import { ManagementReviewSnapshotService } from './management-review-snapshot.service';

describe('ManagementReviewSnapshotService', () => {
  const service = new ManagementReviewSnapshotService();

  it('sorts nested content so equivalent reviews produce the same hash', () => {
    const base = {
      reviewId: 'review',
      companyId: 'company',
      year: 2026,
      version: 1,
      reviewDate: '2026-12-08',
      capturedAt: '2026-12-08T15:00:00.000Z',
      participants: [{ name: 'Ana', role: 'Responsable SST' }],
      authority: {
        userId: 'user',
        name: 'Dirección',
        role: 'Representante legal',
        type: 'legal_representative' as const,
        designationEvidenceDocumentId: null,
      },
      sourceSnapshot: { annualPlan: { activities: 4 } },
    };
    const first = service.build({
      ...base,
      topics: [
        {
          topicKey: 'resources',
          status: ManagementReviewTopicStatus.REVIEWED,
          conclusion: 'Recursos revisados.',
          sourceReferences: ['Presupuesto', 'Plan anual'],
        },
        {
          topicKey: 'annual_plan',
          status: ManagementReviewTopicStatus.REVIEWED,
          conclusion: 'Plan revisado.',
          sourceReferences: [],
        },
      ],
      decisions: [
        {
          id: 'b',
          type: ManagementReviewDecisionType.IMPROVEMENT,
          title: 'Mejorar',
          description: 'Mejorar el indicador.',
          responsibleName: 'Ana',
          targetDate: '2027-03-31',
          resources: 'Tiempo interno',
        },
      ],
    });
    const second = service.build({
      ...base,
      topics: [
        first.topics[0],
        {
          ...first.topics[1],
          sourceReferences: ['Plan anual', 'Presupuesto'],
        },
      ],
      decisions: first.decisions,
    });

    expect(service.hash(first)).toBe(service.hash(second));
  });
});
