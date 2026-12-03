import { InterventionLevel } from '../../common/utils/enums';
import {
  evaluateControlMeasure,
  requiresPriorityMeasure,
  summarizeRiskCoverage,
} from './control-measure-policy';

describe('control measure policy', () => {
  it.each([
    [InterventionLevel.I, true],
    [InterventionLevel.II, true],
    [InterventionLevel.III, false],
    [InterventionLevel.IV, false],
  ])('classifies priority level %s', (level, expected) => {
    expect(requiresPriorityMeasure(level)).toBe(expected);
  });

  it('marks an unfinished past-due measure as overdue', () => {
    expect(
      evaluateControlMeasure({
        status: 'in_progress',
        dueDate: '2026-01-15',
        hasEvidence: false,
        today: new Date('2026-01-16T12:00:00.000Z'),
      }),
    ).toEqual({ isOverdue: true, canComplete: false });
  });

  it('allows completion only when evidence exists', () => {
    expect(
      evaluateControlMeasure({
        status: 'in_progress',
        dueDate: '2026-12-31',
        hasEvidence: true,
      }).canComplete,
    ).toBe(true);
  });

  it('reports priority risks without any linked measure', () => {
    expect(
      summarizeRiskCoverage([
        { id: 'risk-1', level: InterventionLevel.I, measureCount: 0 },
        { id: 'risk-2', level: InterventionLevel.II, measureCount: 2 },
        { id: 'risk-3', level: InterventionLevel.III, measureCount: 0 },
      ]),
    ).toEqual({ priorityRiskCount: 2, uncoveredPriorityRiskCount: 1 });
  });
});
