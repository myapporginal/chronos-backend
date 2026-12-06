import {
  DisseminationAudience,
  type DisseminationCoverageInput,
  type PolicyDraftInput,
  type PolicyValidationError,
  PolicySourceType,
  PolicyVersionStatus,
} from '../sst-policy.types';

export function validatePolicyDraft(
  input: PolicyDraftInput,
): PolicyValidationError[] {
  const errors: PolicyValidationError[] = [];
  if (!input.title.trim()) {
    errors.push({
      field: 'title',
      message: 'Escribe el título de la política.',
    });
  }
  if (input.sourceType === PolicySourceType.AUTHORED && !input.body?.trim()) {
    errors.push({
      field: 'body',
      message: 'Escribe el contenido de la política.',
    });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveDate)) {
    errors.push({
      field: 'effective_date',
      message: 'Selecciona la fecha de la política.',
    });
  }

  const confirmations: Array<{
    value: boolean;
    field: string;
    message: string;
  }> = [
    {
      value: input.companySpecificConfirmed,
      field: 'company_specific_confirmed',
      message:
        'Confirma que la política corresponde a la empresa, sus peligros y su tamaño.',
    },
    {
      value: input.scopeConfirmed,
      field: 'scope_confirmed',
      message:
        'Confirma que la política cubre todos los centros, trabajadores, contratistas y subcontratistas.',
    },
    {
      value: input.hazardControlConfirmed,
      field: 'hazard_control_confirmed',
      message:
        'Confirma el compromiso de identificar peligros, valorar riesgos y establecer controles.',
    },
    {
      value: input.workerProtectionConfirmed,
      field: 'worker_protection_confirmed',
      message:
        'Confirma el compromiso de proteger a los trabajadores mediante la mejora continua.',
    },
    {
      value: input.legalComplianceConfirmed,
      field: 'legal_compliance_confirmed',
      message:
        'Confirma el compromiso de cumplir la normativa vigente sobre riesgos laborales.',
    },
  ];
  errors.push(
    ...confirmations
      .filter((confirmation) => !confirmation.value)
      .map(({ field, message }) => ({ field, message })),
  );
  return errors;
}

export function validateDisseminationCoverage(
  audience: DisseminationAudience,
  input: DisseminationCoverageInput,
): PolicyValidationError[] {
  const errors: PolicyValidationError[] = [];
  const values = [
    ['employee_target', input.employeeTarget],
    ['employee_reached', input.employeeReached],
    ['contractor_target', input.contractorTarget],
    ['contractor_reached', input.contractorReached],
  ] as const;
  for (const [field, value] of values) {
    if (!Number.isInteger(value) || value < 0) {
      errors.push({
        field,
        message:
          'Registra una cantidad válida, sin decimales ni valores negativos.',
      });
    }
  }
  if (errors.length > 0) return errors;

  if (
    audience === DisseminationAudience.COPASST_OR_VIGIA &&
    input.employeeTarget + input.contractorTarget === 0
  ) {
    errors.push({
      field: 'employee_target',
      message: 'Registra cuántos integrantes debían recibir la política.',
    });
    return errors;
  }
  if (input.employeeReached > input.employeeTarget) {
    errors.push({
      field: 'employee_reached',
      message:
        'La cantidad de empleados alcanzados no puede superar el objetivo registrado.',
    });
  } else if (input.employeeReached < input.employeeTarget) {
    errors.push({
      field: 'employee_reached',
      message:
        'La cantidad de empleados alcanzados no cubre el objetivo registrado.',
    });
  }
  if (input.contractorReached > input.contractorTarget) {
    errors.push({
      field: 'contractor_reached',
      message:
        'La cantidad de contratistas alcanzados no puede superar el objetivo registrado.',
    });
  } else if (input.contractorReached < input.contractorTarget) {
    errors.push({
      field: 'contractor_reached',
      message:
        'La cantidad de contratistas alcanzados no cubre el objetivo registrado.',
    });
  }
  return errors;
}

export function evaluatePolicyPreparation(input: {
  status: PolicyVersionStatus | null;
  copasstCovered: boolean;
  organizationCovered: boolean;
  annualReviewComplete: boolean;
}): {
  preparation: 'not_started' | 'in_progress' | 'ready_for_review';
  workflow:
    | 'not_started'
    | 'draft'
    | 'pending_approval'
    | 'published'
    | 'dissemination_complete';
  nextAction:
    | 'create_policy'
    | 'upload_signed_document'
    | 'accept_and_publish'
    | 'complete_copasst_dissemination'
    | 'complete_organization_dissemination'
    | 'complete_annual_review'
    | 'none';
} {
  if (!input.status) {
    return {
      preparation: 'not_started',
      workflow: 'not_started',
      nextAction: 'create_policy',
    };
  }
  if (input.status === PolicyVersionStatus.DRAFT) {
    return {
      preparation: 'in_progress',
      workflow: 'draft',
      nextAction: 'upload_signed_document',
    };
  }
  if (input.status === PolicyVersionStatus.PENDING_APPROVAL) {
    return {
      preparation: 'in_progress',
      workflow: 'pending_approval',
      nextAction: 'accept_and_publish',
    };
  }
  if (!input.copasstCovered) {
    return {
      preparation: 'in_progress',
      workflow: 'published',
      nextAction: 'complete_copasst_dissemination',
    };
  }
  if (!input.organizationCovered) {
    return {
      preparation: 'in_progress',
      workflow: 'published',
      nextAction: 'complete_organization_dissemination',
    };
  }
  if (!input.annualReviewComplete) {
    return {
      preparation: 'in_progress',
      workflow: 'dissemination_complete',
      nextAction: 'complete_annual_review',
    };
  }
  return {
    preparation: 'ready_for_review',
    workflow: 'dissemination_complete',
    nextAction: 'none',
  };
}
