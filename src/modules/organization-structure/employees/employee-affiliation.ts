export enum WorkerType {
  EMPLOYEE = 'employee',
  CONTRACTOR = 'contractor',
}

export enum AffiliationStatus {
  MISSING_INFORMATION = 'missing_information',
  PENDING_REVIEW = 'pending_review',
  INFORMATION_REVIEWED = 'information_reviewed',
}

export interface AffiliationInput {
  epsName: string | null;
  afpName: string | null;
  arlName: string | null;
  affiliationCheckedAt: string | null;
}

export interface AffiliationEvaluation {
  status: AffiliationStatus;
  missingFields: string[];
}

const affiliationFields: Array<{
  property: keyof Pick<AffiliationInput, 'epsName' | 'afpName' | 'arlName'>;
  apiName: string;
}> = [
  { property: 'epsName', apiName: 'eps_name' },
  { property: 'afpName', apiName: 'afp_name' },
  { property: 'arlName', apiName: 'arl_name' },
];

export function evaluateAffiliation(
  input: AffiliationInput,
): AffiliationEvaluation {
  const missingFields = affiliationFields
    .filter(({ property }) => !input[property]?.trim())
    .map(({ apiName }) => apiName);

  if (missingFields.length > 0) {
    return {
      status: AffiliationStatus.MISSING_INFORMATION,
      missingFields,
    };
  }

  return {
    status: input.affiliationCheckedAt
      ? AffiliationStatus.INFORMATION_REVIEWED
      : AffiliationStatus.PENDING_REVIEW,
    missingFields: [],
  };
}
