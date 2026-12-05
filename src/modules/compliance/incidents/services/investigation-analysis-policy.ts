import {
  InvestigationCauseLevel,
  InvestigationCauseNature,
} from '../types/work-event.types';

interface CauseInput {
  id: string;
  level: InvestigationCauseLevel;
  nature: InvestigationCauseNature;
}

interface ActionInput {
  causeIds: string[];
}

interface AnalysisInput {
  factualNarrative: string | null;
  conclusions: string | null;
  causes: CauseInput[];
  actions: ActionInput[];
}

export interface InvestigationAnalysisIssue {
  field:
    | 'factual_narrative'
    | 'immediate_causes'
    | 'basic_causes'
    | 'conclusions'
    | 'actions'
    | 'action_causes';
  message: string;
  action_index?: number;
}

export function evaluateInvestigationAnalysis(input: AnalysisInput): {
  readyForReview: boolean;
  issues: InvestigationAnalysisIssue[];
} {
  const issues: InvestigationAnalysisIssue[] = [];
  if (!input.factualNarrative?.trim()) {
    issues.push({
      field: 'factual_narrative',
      message: 'Completa el relato factual de la investigación.',
    });
  }
  if (
    !input.causes.some(
      (cause) => cause.level === InvestigationCauseLevel.IMMEDIATE,
    )
  ) {
    issues.push({
      field: 'immediate_causes',
      message: 'Registra al menos una causa inmediata.',
    });
  }
  if (
    !input.causes.some((cause) => cause.level === InvestigationCauseLevel.BASIC)
  ) {
    issues.push({
      field: 'basic_causes',
      message: 'Registra al menos una causa básica o mediata.',
    });
  }
  if (!input.conclusions?.trim()) {
    issues.push({
      field: 'conclusions',
      message: 'Registra las conclusiones de la investigación.',
    });
  }
  if (input.actions.length === 0) {
    issues.push({
      field: 'actions',
      message: 'Registra al menos una medida de intervención.',
    });
  }
  input.actions.forEach((action, index) => {
    if (action.causeIds.length === 0) {
      issues.push({
        field: 'action_causes',
        action_index: index,
        message: `La medida ${index + 1} debe relacionarse con al menos una causa.`,
      });
    }
  });
  return { readyForReview: issues.length === 0, issues };
}
