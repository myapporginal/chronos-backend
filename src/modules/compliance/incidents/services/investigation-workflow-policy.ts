import { FieldIssue } from '../types/work-event.types';

interface SubmissionInput {
  teamReady: boolean;
  analysisReady: boolean;
}

interface ClosureInput {
  technicallyApproved: boolean;
  participantAcceptances: boolean[];
  representativeAccepted: boolean;
  snapshotIsCurrent: boolean;
}

export function evaluateInvestigationSubmission(input: SubmissionInput): {
  ready: boolean;
  issues: FieldIssue[];
} {
  const issues: FieldIssue[] = [];
  if (!input.teamReady) {
    issues.push({
      field: 'team',
      message: 'Completa el equipo investigador antes de enviarlo a revisión.',
    });
  }
  if (!input.analysisReady) {
    issues.push({
      field: 'analysis',
      message: 'Completa el análisis causal antes de enviarlo a revisión.',
    });
  }
  return { ready: issues.length === 0, issues };
}

export function evaluateInvestigationClosure(input: ClosureInput): {
  ready: boolean;
  issues: FieldIssue[];
} {
  const issues: FieldIssue[] = [];
  if (!input.technicallyApproved) {
    issues.push({
      field: 'technical_review',
      message: 'La revisión técnica aún no ha sido aprobada.',
    });
  }
  if (
    input.participantAcceptances.length === 0 ||
    input.participantAcceptances.some((accepted) => !accepted)
  ) {
    issues.push({
      field: 'participant_acceptances',
      message: 'Falta la aceptación de una o más personas investigadoras.',
    });
  }
  if (!input.representativeAccepted) {
    issues.push({
      field: 'representative_acceptance',
      message: 'Falta la aceptación del representante legal o su delegado.',
    });
  }
  if (!input.snapshotIsCurrent) {
    issues.push({
      field: 'snapshot',
      message: 'La versión revisada ya no coincide con el expediente actual.',
    });
  }
  return { ready: issues.length === 0, issues };
}
