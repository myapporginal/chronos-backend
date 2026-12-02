import { PayrollPeriodStatus } from '../types/payroll.types';

export { PayrollPeriodStatus } from '../types/payroll.types';

interface PayrollPeriodEvaluationInput {
  employeeCount: number;
  contractorIds: string[];
  hasCompanyEvidence: boolean;
  supportedContractorIds: string[];
}

export interface PayrollPeriodEvaluation {
  status: PayrollPeriodStatus;
  missingCompanyEvidence: boolean;
  missingContractorIds: string[];
}

export function evaluatePayrollPeriod(
  input: PayrollPeriodEvaluationInput,
): PayrollPeriodEvaluation {
  const supported = new Set(input.supportedContractorIds);
  const missingContractorIds = input.contractorIds.filter(
    (contractorId) => !supported.has(contractorId),
  );
  const missingCompanyEvidence =
    input.employeeCount > 0 && !input.hasCompanyEvidence;
  const hasAnyEvidence =
    input.hasCompanyEvidence || input.supportedContractorIds.length > 0;

  let status = PayrollPeriodStatus.EVIDENCE_REGISTERED;
  if (!hasAnyEvidence) status = PayrollPeriodStatus.MISSING;
  else if (missingCompanyEvidence || missingContractorIds.length > 0) {
    status = PayrollPeriodStatus.INCOMPLETE;
  }

  return { status, missingCompanyEvidence, missingContractorIds };
}
