import {
  MedicalEvaluationAccessLevel,
  projectMedicalEvaluationOverview,
  resolveMedicalEvaluationAccess,
} from './medical-evaluation-access';

describe('projectMedicalEvaluationOverview', () => {
  const overview = {
    summary: { active_worker_count: 1, follow_up_count: 1 },
    workers: [{ id: 'worker-1', full_name: 'Laura Gómez' }],
    evaluations: [
      {
        id: 'evaluation-1',
        employee_id: 'worker-1',
        restrictions: 'No levantar cargas',
      },
    ],
  };

  it('removes identities and occupational details from aggregate access', () => {
    expect(
      projectMedicalEvaluationOverview(
        overview,
        MedicalEvaluationAccessLevel.AGGREGATE,
      ),
    ).toEqual({
      access_level: MedicalEvaluationAccessLevel.AGGREGATE,
      summary: overview.summary,
      workers: null,
      evaluations: null,
    });
  });

  it('keeps individual records for authorized managers', () => {
    expect(
      projectMedicalEvaluationOverview(
        overview,
        MedicalEvaluationAccessLevel.INDIVIDUAL,
      ),
    ).toEqual({
      access_level: MedicalEvaluationAccessLevel.INDIVIDUAL,
      ...overview,
    });
  });
});

describe('resolveMedicalEvaluationAccess', () => {
  it('keeps legal representative scopes at aggregate access', () => {
    expect(
      resolveMedicalEvaluationAccess([
        'view:compliance:own-company',
        'accept:annual-plan:own-company',
      ]),
    ).toBe(MedicalEvaluationAccessLevel.AGGREGATE);
  });

  it('does not grant individual access through the general compliance permission', () => {
    expect(
      resolveMedicalEvaluationAccess(['save:compliance:own-company']),
    ).toBe(MedicalEvaluationAccessLevel.AGGREGATE);
  });

  it('grants individual access only through the dedicated medical permission', () => {
    expect(
      resolveMedicalEvaluationAccess(['view:medical-records:own-company']),
    ).toBe(MedicalEvaluationAccessLevel.INDIVIDUAL);
  });
});
