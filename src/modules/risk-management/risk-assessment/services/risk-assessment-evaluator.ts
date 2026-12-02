import { InterventionLevel, RiskAcceptability } from '../../common/utils/enums';

export interface RiskAssessmentResult {
  np: number;
  nr: number;
  interventionLevel: InterventionLevel;
  acceptability: RiskAcceptability;
}

export function evaluateRisk(
  nd: number,
  ne: number,
  nc: number,
): RiskAssessmentResult {
  const np = nd * ne;
  const nr = np * nc;
  const interventionLevel = resolveInterventionLevel(nr);
  return {
    np,
    nr,
    interventionLevel,
    acceptability: resolveAcceptability(interventionLevel),
  };
}

export function resolveInterventionLevel(nr: number): InterventionLevel {
  if (nr >= 600) return InterventionLevel.I;
  if (nr >= 150) return InterventionLevel.II;
  if (nr >= 40) return InterventionLevel.III;
  return InterventionLevel.IV;
}

function resolveAcceptability(level: InterventionLevel): RiskAcceptability {
  const values: Record<InterventionLevel, RiskAcceptability> = {
    [InterventionLevel.I]: RiskAcceptability.NOT_ACCEPTABLE,
    [InterventionLevel.II]: RiskAcceptability.NOT_ACCEPTABLE_WITH_CONTROLS,
    [InterventionLevel.III]: RiskAcceptability.ACCEPTABLE_WITH_SPECIFIC_CONTROL,
    [InterventionLevel.IV]: RiskAcceptability.ACCEPTABLE,
  };
  return values[level];
}
