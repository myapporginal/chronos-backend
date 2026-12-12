export enum MedicalEvaluationAccessLevel {
  AGGREGATE = 'aggregate',
  INDIVIDUAL = 'individual',
}

export function resolveMedicalEvaluationAccess(
  scopes: string[],
): MedicalEvaluationAccessLevel {
  return scopes.some((scope) =>
    [
      'view:medical-records:own-company',
      'save:medical-records:own-company',
    ].includes(scope),
  )
    ? MedicalEvaluationAccessLevel.INDIVIDUAL
    : MedicalEvaluationAccessLevel.AGGREGATE;
}

interface MedicalEvaluationOverviewInput<TSummary, TWorker, TEvaluation> {
  summary: TSummary;
  workers: TWorker[];
  evaluations: TEvaluation[];
}

export function projectMedicalEvaluationOverview<
  TSummary,
  TWorker,
  TEvaluation,
>(
  overview: MedicalEvaluationOverviewInput<TSummary, TWorker, TEvaluation>,
  accessLevel: MedicalEvaluationAccessLevel,
) {
  if (accessLevel === MedicalEvaluationAccessLevel.AGGREGATE) {
    return {
      access_level: accessLevel,
      summary: overview.summary,
      workers: null,
      evaluations: null,
    };
  }
  return { access_level: accessLevel, ...overview };
}
