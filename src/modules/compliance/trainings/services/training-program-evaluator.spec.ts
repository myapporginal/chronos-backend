import { TrainingStatus } from '../types/training.types';
import { evaluateTrainingProgram } from './training-program-evaluator';

describe('evaluateTrainingProgram', () => {
  const training = {
    scheduledAt: new Date('2026-03-10T14:00:00.000Z'),
    status: TrainingStatus.SCHEDULED,
    participantIds: ['worker-1'],
    riskIds: ['risk-1'],
  };

  it('requires Article 9 coverage for every active worker and priority risk', () => {
    expect(
      evaluateTrainingProgram(
        9,
        2026,
        ['worker-1', 'worker-2'],
        ['risk-1', 'risk-2'],
        [training],
      ),
    ).toEqual({
      status: 'in_preparation',
      activityCount: 1,
      missingWorkerIds: ['worker-2'],
      missingPriorityRiskIds: ['risk-2'],
      requiresAllLevels: true,
    });
  });

  it('does not apply the Article 9 all-level rule to Article 3', () => {
    expect(
      evaluateTrainingProgram(
        3,
        2026,
        ['worker-1', 'worker-2'],
        ['risk-1'],
        [training],
      ),
    ).toEqual(
      expect.objectContaining({
        status: 'ready_for_review',
        missingWorkerIds: [],
        requiresAllLevels: false,
      }),
    );
  });
});
