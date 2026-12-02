export type RiskMatrixStatus = 'draft' | 'approved';

export type ApprovalBlockerCode =
  | 'ALREADY_APPROVED'
  | 'VERSION_CHANGED'
  | 'EMPTY_MATRIX'
  | 'RESPONSIBLE_MISSING'
  | 'LICENSE_EXPIRED';

interface MatrixState {
  status: RiskMatrixStatus;
  currentVersion: number;
}

interface ApprovalContext extends MatrixState {
  expectedVersion: number;
  assessmentCount: number;
  hasResponsible: boolean;
  licenseExpired: boolean;
}

export function getDraftAfterChange(state: MatrixState): MatrixState {
  if (state.status === 'approved') {
    return { status: 'draft', currentVersion: state.currentVersion + 1 };
  }
  return { status: 'draft', currentVersion: state.currentVersion };
}

export function getApprovalBlockers(
  context: ApprovalContext,
): ApprovalBlockerCode[] {
  const blockers: ApprovalBlockerCode[] = [];
  if (context.status === 'approved') blockers.push('ALREADY_APPROVED');
  if (context.expectedVersion !== context.currentVersion) {
    blockers.push('VERSION_CHANGED');
  }
  if (context.assessmentCount === 0) blockers.push('EMPTY_MATRIX');
  if (!context.hasResponsible) blockers.push('RESPONSIBLE_MISSING');
  if (context.hasResponsible && context.licenseExpired) {
    blockers.push('LICENSE_EXPIRED');
  }
  return blockers;
}
