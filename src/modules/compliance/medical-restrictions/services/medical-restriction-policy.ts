export enum MedicalRestrictionAccessLevel {
  AGGREGATE = 'aggregate',
  OPERATIONAL = 'operational',
  CLINICAL = 'clinical',
}

export enum MedicalRestrictionStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  IMPLEMENTED = 'implemented',
  CLOSED = 'closed',
}

const CLINICAL_PERMISSIONS = new Set([
  'view:medical-records:own-company',
  'save:medical-records:own-company',
]);
const OPERATIONAL_PERMISSIONS = new Set([
  'view:medical-actions:own-company',
  'save:medical-actions:own-company',
]);

export interface MedicalRestrictionValidationError {
  field: string;
  message: string;
}

interface FollowUpInput {
  issuedOn: string;
  dueOn: string;
  status: MedicalRestrictionStatus;
  implementedOn: string | null;
  followUpOn: string | null;
  result: string | null;
  referralType: string;
  referralFiledOn: string | null;
  referralReference: string | null;
}

export function resolveMedicalRestrictionAccess(
  scopes: string[],
): MedicalRestrictionAccessLevel {
  if (scopes.some((scope) => CLINICAL_PERMISSIONS.has(scope))) {
    return MedicalRestrictionAccessLevel.CLINICAL;
  }
  if (scopes.some((scope) => OPERATIONAL_PERMISSIONS.has(scope))) {
    return MedicalRestrictionAccessLevel.OPERATIONAL;
  }
  return MedicalRestrictionAccessLevel.AGGREGATE;
}

export function projectMedicalRestrictionOverview<
  TSummary,
  TCase extends {
    id: string;
    worker: unknown;
    operational: unknown;
    clinical: unknown;
  },
>(
  overview: { summary: TSummary; cases: TCase[] },
  accessLevel: MedicalRestrictionAccessLevel,
) {
  if (accessLevel === MedicalRestrictionAccessLevel.AGGREGATE) {
    return {
      access_level: accessLevel,
      summary: overview.summary,
      cases: null,
    };
  }
  if (accessLevel === MedicalRestrictionAccessLevel.OPERATIONAL) {
    return {
      access_level: accessLevel,
      summary: overview.summary,
      cases: overview.cases.map(({ id, worker, operational }) => ({
        id,
        worker,
        operational,
      })),
    };
  }
  return { access_level: accessLevel, ...overview };
}

export function validateMedicalRestrictionFollowUp(
  input: FollowUpInput,
): MedicalRestrictionValidationError[] {
  return [
    ...validateMedicalRestrictionTimeline(input),
    ...validateMedicalRestrictionImplementation(input),
    ...validateMedicalRestrictionReferral(input),
  ];
}

function validateMedicalRestrictionTimeline(
  input: FollowUpInput,
): MedicalRestrictionValidationError[] {
  const errors: MedicalRestrictionValidationError[] = [];
  if (input.dueOn < input.issuedOn) {
    errors.push({
      field: 'due_on',
      message: 'La fecha límite no puede ser anterior a la recomendación.',
    });
  }
  if (input.status === MedicalRestrictionStatus.CLOSED && !input.followUpOn) {
    errors.push({
      field: 'follow_up_on',
      message: 'Registra la fecha de seguimiento antes de cerrar.',
    });
  }
  return errors;
}

function validateMedicalRestrictionImplementation(
  input: FollowUpInput,
): MedicalRestrictionValidationError[] {
  if (
    ![
      MedicalRestrictionStatus.IMPLEMENTED,
      MedicalRestrictionStatus.CLOSED,
    ].includes(input.status)
  ) {
    return [];
  }
  const errors: MedicalRestrictionValidationError[] = [];
  if (!input.implementedOn) {
    errors.push({
      field: 'implemented_on',
      message: 'Registra cuándo se implementó la actuación.',
    });
  }
  if (!input.result?.trim()) {
    errors.push({
      field: 'result',
      message: 'Describe el resultado de la actuación.',
    });
  }
  return errors;
}

function validateMedicalRestrictionReferral(
  input: FollowUpInput,
): MedicalRestrictionValidationError[] {
  if (input.referralType === 'none') return [];
  const errors: MedicalRestrictionValidationError[] = [];
  if (!input.referralFiledOn) {
    errors.push({
      field: 'referral_filed_on',
      message: 'Registra la fecha de remisión.',
    });
  }
  if (!input.referralReference?.trim()) {
    errors.push({
      field: 'referral_reference',
      message: 'Registra la constancia o radicado de la remisión.',
    });
  }
  return errors;
}
