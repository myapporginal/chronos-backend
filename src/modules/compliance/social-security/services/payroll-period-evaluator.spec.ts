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
        highRiskEmployeeIds: [],
        supportedHighRiskEmployeeIds: [],
      }).status,
    ).toBe(PayrollPeriodStatus.MISSING);
  });

  it('reports incomplete evidence when the main payroll exists but a contractor support is missing', () => {
    const result = evaluatePayrollPeriod({
      employeeCount: 2,
      contractorIds: ['contractor-1', 'contractor-2'],
      hasCompanyEvidence: true,
      supportedContractorIds: ['contractor-1'],
      highRiskEmployeeIds: [],
      supportedHighRiskEmployeeIds: [],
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
        highRiskEmployeeIds: [],
        supportedHighRiskEmployeeIds: [],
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
        highRiskEmployeeIds: [],
        supportedHighRiskEmployeeIds: [],
      }).status,
    ).toBe(PayrollPeriodStatus.EVIDENCE_REGISTERED);
  });

  it('keeps an Article 9 period incomplete while a high-risk pension support is missing', () => {
    const result = evaluatePayrollPeriod({
      employeeCount: 2,
      contractorIds: [],
      hasCompanyEvidence: true,
      supportedContractorIds: [],
      highRiskEmployeeIds: ['employee-1'],
      supportedHighRiskEmployeeIds: [],
    });

    expect(result.status).toBe(PayrollPeriodStatus.INCOMPLETE);
    expect(result.missingHighRiskEmployeeIds).toEqual(['employee-1']);
  });

  it('accepts high-risk pension support only for the required worker', () => {
    const result = evaluatePayrollPeriod({
      employeeCount: 2,
      contractorIds: [],
      hasCompanyEvidence: true,
      supportedContractorIds: [],
      highRiskEmployeeIds: ['employee-1'],
      supportedHighRiskEmployeeIds: ['employee-1'],
    });

    expect(result.status).toBe(PayrollPeriodStatus.EVIDENCE_REGISTERED);
    expect(result.missingHighRiskEmployeeIds).toEqual([]);
  });
});
