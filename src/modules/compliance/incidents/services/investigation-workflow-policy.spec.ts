import {
  evaluateInvestigationClosure,
  evaluateInvestigationSubmission,
} from './investigation-workflow-policy';

describe('investigation workflow policy', () => {
  it('requires both the team and causal analysis before technical review', () => {
    expect(
      evaluateInvestigationSubmission({
        teamReady: true,
        analysisReady: false,
      }),
    ).toEqual({
      ready: false,
      issues: [
        {
          field: 'analysis',
          message: 'Completa el análisis causal antes de enviarlo a revisión.',
        },
      ],
    });
  });

  it('requires technical approval and every expected acceptance to close', () => {
    expect(
      evaluateInvestigationClosure({
        technicallyApproved: true,
        participantAcceptances: [true, false],
        representativeAccepted: false,
        snapshotIsCurrent: true,
      }),
    ).toEqual({
      ready: false,
      issues: [
        {
          field: 'participant_acceptances',
          message: 'Falta la aceptación de una o más personas investigadoras.',
        },
        {
          field: 'representative_acceptance',
          message: 'Falta la aceptación del representante legal o su delegado.',
        },
      ],
    });
  });

  it('rejects closure when the frozen versions no longer match', () => {
    const result = evaluateInvestigationClosure({
      technicallyApproved: true,
      participantAcceptances: [true],
      representativeAccepted: true,
      snapshotIsCurrent: false,
    });

    expect(result.ready).toBe(false);
    expect(result.issues[0].field).toBe('snapshot');
  });
});
