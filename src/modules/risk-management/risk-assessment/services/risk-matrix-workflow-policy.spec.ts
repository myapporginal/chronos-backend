import {
  getDraftAfterChange,
  getApprovalBlockers,
} from './risk-matrix-workflow-policy';

describe('RiskMatrixWorkflowPolicy', () => {
  it('opens exactly one new draft version when an approved matrix changes', () => {
    expect(
      getDraftAfterChange({ status: 'approved', currentVersion: 3 }),
    ).toEqual({ status: 'draft', currentVersion: 4 });
  });

  it('keeps the current version while an existing draft changes', () => {
    expect(getDraftAfterChange({ status: 'draft', currentVersion: 4 })).toEqual(
      { status: 'draft', currentVersion: 4 },
    );
  });

  it('blocks approval when the expected version is stale or evidence is incomplete', () => {
    expect(
      getApprovalBlockers({
        status: 'draft',
        currentVersion: 4,
        expectedVersion: 3,
        assessmentCount: 0,
        hasResponsible: false,
        licenseExpired: false,
      }),
    ).toEqual(['VERSION_CHANGED', 'EMPTY_MATRIX', 'RESPONSIBLE_MISSING']);
  });

  it('allows approval only for the current complete draft', () => {
    expect(
      getApprovalBlockers({
        status: 'draft',
        currentVersion: 4,
        expectedVersion: 4,
        assessmentCount: 2,
        hasResponsible: true,
        licenseExpired: false,
      }),
    ).toEqual([]);
  });
});
