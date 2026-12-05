import { PayrollPeriodStatus } from '../types/payroll.types';

export { PayrollPeriodStatus } from '../types/payroll.types';

interface PayrollPeriodEvaluationInput {
  employeeCount: number;
  contractorIds: string[];
  hasCompanyEvidence: boolean;
  supportedContractorIds: string[];
  highRiskEmployeeIds: string[];
  supportedHighRiskEmployeeIds: string[];
}

export interface PayrollPeriodEvaluation {
  status: PayrollPeriodStatus;
  missingCompanyEvidence: boolean;
  missingContractorIds: string[];
  missingHighRiskEmployeeIds: string[];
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
  const supportedHighRisk = new Set(input.supportedHighRiskEmployeeIds);
  const missingHighRiskEmployeeIds = input.highRiskEmployeeIds.filter(
    (employeeId) => !supportedHighRisk.has(employeeId),
  );
  const hasAnyEvidence =
    input.hasCompanyEvidence ||
    input.supportedContractorIds.length > 0 ||
    input.supportedHighRiskEmployeeIds.length > 0;

  let status = PayrollPeriodStatus.EVIDENCE_REGISTERED;
  if (!hasAnyEvidence) status = PayrollPeriodStatus.MISSING;
  else if (
    missingCompanyEvidence ||
    missingContractorIds.length > 0 ||
    missingHighRiskEmployeeIds.length > 0
  ) {
    status = PayrollPeriodStatus.INCOMPLETE;
  }

  return {
    status,
    missingCompanyEvidence,
    missingContractorIds,
    missingHighRiskEmployeeIds,
  };
}
