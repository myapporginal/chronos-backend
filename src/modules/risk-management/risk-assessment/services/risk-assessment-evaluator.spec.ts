import {
  InterventionLevel,
  RiskAcceptability,
} from '../../common/utils/enums';
import {
  evaluateRisk,
  resolveInterventionLevel,
} from './risk-assessment-evaluator';

describe('risk assessment evaluator', () => {
  it.each([
    [600, InterventionLevel.I],
    [150, InterventionLevel.II],
    [40, InterventionLevel.III],
    [20, InterventionLevel.IV],
  ])('classifies NR %s as level %s', (nr, expected) => {
    expect(resolveInterventionLevel(nr)).toBe(expected);
  });

  it('calculates GTC 45 values and acceptability from the selected factors', () => {
    expect(evaluateRisk(6, 3, 25)).toEqual({
      np: 18,
      nr: 450,
      interventionLevel: InterventionLevel.II,
      acceptability: RiskAcceptability.NOT_ACCEPTABLE_WITH_CONTROLS,
    });
  });
});
