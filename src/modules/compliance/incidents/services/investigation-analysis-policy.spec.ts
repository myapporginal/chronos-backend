import {
  InvestigationCauseLevel,
  InvestigationCauseNature,
} from '../types/work-event.types';
import { evaluateInvestigationAnalysis } from './investigation-analysis-policy';

describe('Investigation analysis policy', () => {
  it('explains every section missing from an empty draft', () => {
    const result = evaluateInvestigationAnalysis({
      factualNarrative: null,
      conclusions: null,
      causes: [],
      actions: [],
    });

    expect(result.readyForReview).toBe(false);
    expect(result.issues.map((issue) => issue.field)).toEqual([
      'factual_narrative',
      'immediate_causes',
      'basic_causes',
      'conclusions',
      'actions',
    ]);
  });

  it('accepts a complete analysis without requiring a specific technique', () => {
    const result = evaluateInvestigationAnalysis({
      factualNarrative:
        'La persona transitaba por un corredor durante su jornada.',
      conclusions:
        'La superficie y el control operativo favorecieron el evento.',
      causes: [
        {
          id: 'immediate',
          level: InvestigationCauseLevel.IMMEDIATE,
          nature: InvestigationCauseNature.CONDITION,
        },
        {
          id: 'basic',
          level: InvestigationCauseLevel.BASIC,
          nature: InvestigationCauseNature.CONDITION,
        },
      ],
      actions: [{ causeIds: ['immediate', 'basic'] }],
    });

    expect(result).toEqual({ readyForReview: true, issues: [] });
  });

  it('rejects an action that is not linked to a cause', () => {
    const result = evaluateInvestigationAnalysis({
      factualNarrative: 'Relato factual suficiente para el análisis.',
      conclusions: 'Conclusión de la investigación.',
      causes: [
        {
          id: 'immediate',
          level: InvestigationCauseLevel.IMMEDIATE,
          nature: InvestigationCauseNature.ACT,
        },
        {
          id: 'basic',
          level: InvestigationCauseLevel.BASIC,
          nature: InvestigationCauseNature.CONDITION,
        },
      ],
      actions: [{ causeIds: [] }],
    });

    expect(result.readyForReview).toBe(false);
    expect(result.issues).toEqual([
      expect.objectContaining({ field: 'action_causes', action_index: 0 }),
    ]);
  });
});
