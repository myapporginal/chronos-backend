import { evaluateAnnualPlan } from './annual-plan-evaluator';

describe('evaluateAnnualPlan', () => {
  it('separates overdue activities from completed coverage', () => {
    const result = evaluateAnnualPlan(
      [
        { id: 'one', status: 'completed', dueDate: '2026-02-01' },
        { id: 'two', status: 'planned', dueDate: '2026-03-01' },
        { id: 'three', status: 'cancelled', dueDate: '2026-01-01' },
      ],
      new Date('2026-04-01T12:00:00.000Z'),
    );

    expect(result).toEqual({
      activityCount: 3,
      activeActivityCount: 2,
      completedCount: 1,
      overdueCount: 1,
      completionPercentage: 50,
      overdueActivityIds: ['two'],
    });
  });

  it('does not present an empty plan as complete', () => {
    expect(evaluateAnnualPlan([], new Date())).toEqual(
      expect.objectContaining({ activityCount: 0, completionPercentage: 0 }),
    );
  });
});
