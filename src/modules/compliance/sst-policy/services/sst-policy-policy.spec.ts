import {
  DisseminationAudience,
  PolicySourceType,
  PolicyVersionStatus,
} from '../sst-policy.types';
import {
  evaluatePolicyPreparation,
  validateDisseminationCoverage,
  validatePolicyDraft,
} from './sst-policy-policy';

describe('SST policy rules', () => {
  const completeDraft = {
    sourceType: PolicySourceType.AUTHORED,
    title: 'Política de Seguridad y Salud en el Trabajo',
    body: 'La organización protege a sus trabajadores y controla sus riesgos laborales.',
    effectiveDate: '2026-12-06',
    companySpecificConfirmed: true,
    scopeConfirmed: true,
    hazardControlConfirmed: true,
    workerProtectionConfirmed: true,
    legalComplianceConfirmed: true,
  };

  it('requires authored policies to contain text and all mandatory commitments', () => {
    expect(
      validatePolicyDraft({
        ...completeDraft,
        body: '',
        scopeConfirmed: false,
      }),
    ).toEqual([
      { field: 'body', message: 'Escribe el contenido de la política.' },
      {
        field: 'scope_confirmed',
        message:
          'Confirma que la política cubre todos los centros, trabajadores, contratistas y subcontratistas.',
      },
    ]);
  });

  it('allows an imported policy without duplicating its text', () => {
    expect(
      validatePolicyDraft({
        ...completeDraft,
        sourceType: PolicySourceType.IMPORTED,
        body: null,
      }),
    ).toEqual([]);
  });

  it('does not add coverage from separate campaigns because recipients may overlap', () => {
    expect(
      validateDisseminationCoverage(DisseminationAudience.ORGANIZATION, {
        employeeTarget: 12,
        employeeReached: 8,
        contractorTarget: 4,
        contractorReached: 4,
      }),
    ).toEqual([
      {
        field: 'employee_reached',
        message:
          'La cantidad de empleados alcanzados no cubre el objetivo registrado.',
      },
    ]);
  });

  it('requires a non-empty COPASST or Vigía audience', () => {
    expect(
      validateDisseminationCoverage(DisseminationAudience.COPASST_OR_VIGIA, {
        employeeTarget: 0,
        employeeReached: 0,
        contractorTarget: 0,
        contractorReached: 0,
      }),
    ).toEqual([
      {
        field: 'employee_target',
        message: 'Registra cuántos integrantes debían recibir la política.',
      },
    ]);
  });

  it('keeps publication, dissemination and annual review as separate milestones', () => {
    expect(
      evaluatePolicyPreparation({
        status: PolicyVersionStatus.PUBLISHED,
        copasstCovered: true,
        organizationCovered: false,
        annualReviewComplete: true,
      }),
    ).toEqual({
      preparation: 'in_progress',
      workflow: 'published',
      nextAction: 'complete_organization_dissemination',
    });

    expect(
      evaluatePolicyPreparation({
        status: PolicyVersionStatus.PUBLISHED,
        copasstCovered: true,
        organizationCovered: true,
        annualReviewComplete: true,
      }),
    ).toEqual({
      preparation: 'ready_for_review',
      workflow: 'dissemination_complete',
      nextAction: 'none',
    });
  });
});
