import { evaluateTrainingCoverage } from './training-coverage-evaluator';

describe('evaluateTrainingCoverage', () => {
  it('reports missing attendance without claiming compliance', () => {
    expect(
      evaluateTrainingCoverage(
        ['worker-1', 'worker-2', 'worker-3'],
        ['worker-1', 'worker-3'],
      ),
    ).toEqual({
      invitedCount: 3,
      attendedCount: 2,
      coveragePercentage: 67,
      missingParticipantIds: ['worker-2'],
      evidenceStatus: 'partial_attendance',
    });
  });

  it('marks the attendance record as complete when every participant confirmed', () => {
    expect(
      evaluateTrainingCoverage(['worker-1'], ['worker-1']).evidenceStatus,
    ).toBe('attendance_registered');
  });

  it('keeps an empty roster distinguishable from complete attendance', () => {
    expect(evaluateTrainingCoverage([], [])).toEqual(
      expect.objectContaining({
        coveragePercentage: 0,
        evidenceStatus: 'no_participants',
      }),
    );
  });
});
