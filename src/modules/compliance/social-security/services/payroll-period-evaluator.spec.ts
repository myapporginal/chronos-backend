import {
  PayrollPeriodStatus,
  evaluatePayrollPeriod,
} from './payroll-period-evaluator';

describe('evaluatePayrollPeriod', () => {
  it('reports a period without any evidence as missing', () => {
    expect(
      evaluatePayrollPeriod({
        employeeCount: 2,
        contractorIds: ['contractor-1'],
        hasCompanyEvidence: false,
        supportedContractorIds: [],
      }).status,
    ).toBe(PayrollPeriodStatus.MISSING);
  });

  it('reports incomplete evidence when the main payroll exists but a contractor support is missing', () => {
    const result = evaluatePayrollPeriod({
      employeeCount: 2,
      contractorIds: ['contractor-1', 'contractor-2'],
      hasCompanyEvidence: true,
      supportedContractorIds: ['contractor-1'],
    });

    expect(result.status).toBe(PayrollPeriodStatus.INCOMPLETE);
    expect(result.missingContractorIds).toEqual(['contractor-2']);
  });

  it('registers complete evidence when the main payroll and contractor supports are present', () => {
    expect(
      evaluatePayrollPeriod({
        employeeCount: 2,
        contractorIds: ['contractor-1'],
        hasCompanyEvidence: true,
        supportedContractorIds: ['contractor-1'],
      }).status,
    ).toBe(PayrollPeriodStatus.EVIDENCE_REGISTERED);
  });

  it('does not require a company payroll when the period only has contractors', () => {
    expect(
      evaluatePayrollPeriod({
        employeeCount: 0,
        contractorIds: ['contractor-1'],
        hasCompanyEvidence: false,
        supportedContractorIds: ['contractor-1'],
      }).status,
    ).toBe(PayrollPeriodStatus.EVIDENCE_REGISTERED);
  });
});
