import {
  MedicalRestrictionAccessLevel,
  MedicalRestrictionStatus,
  projectMedicalRestrictionOverview,
  resolveMedicalRestrictionAccess,
  validateMedicalRestrictionFollowUp,
} from './medical-restriction-policy';

describe('medical restriction access', () => {
  const overview = {
    summary: { total: 1, pending: 1, overdue: 0, implemented: 0 },
    cases: [
      {
        id: 'case-1',
        worker: {
          id: 'worker-1',
          name: 'Laura Gómez',
          document_number: '1001',
        },
        operational: {
          instruction: 'Evitar manipulación manual de cargas.',
          responsible_name: 'Jefe de operaciones',
        },
        clinical: {
          provider_name: 'IPS Ocupacional',
          restrictions: 'No levantar más de 5 kg.',
          recommendations: 'Pausas cada dos horas.',
        },
      },
    ],
  };

  it('keeps general compliance access aggregate', () => {
    expect(
      resolveMedicalRestrictionAccess(['save:compliance:own-company']),
    ).toBe(MedicalRestrictionAccessLevel.AGGREGATE);
  });

  it('projects only the minimum instruction for operational access', () => {
    const result = projectMedicalRestrictionOverview(
      overview,
      MedicalRestrictionAccessLevel.OPERATIONAL,
    );

    expect(result).toEqual({
      access_level: MedicalRestrictionAccessLevel.OPERATIONAL,
      summary: overview.summary,
      cases: [
        {
          id: 'case-1',
          worker: overview.cases[0].worker,
          operational: overview.cases[0].operational,
        },
      ],
    });
    expect(JSON.stringify(result)).not.toContain('No levantar más de 5 kg');
    expect(JSON.stringify(result)).not.toContain('IPS Ocupacional');
  });

  it('keeps protected context for dedicated clinical access', () => {
    expect(
      projectMedicalRestrictionOverview(
        overview,
        MedicalRestrictionAccessLevel.CLINICAL,
      ),
    ).toEqual({
      access_level: MedicalRestrictionAccessLevel.CLINICAL,
      ...overview,
    });
  });
});

describe('validateMedicalRestrictionFollowUp', () => {
  const valid = {
    issuedOn: '2026-01-10',
    dueOn: '2026-01-20',
    status: MedicalRestrictionStatus.IN_PROGRESS,
    implementedOn: null,
    followUpOn: null,
    result: null,
    referralType: 'none' as const,
    referralFiledOn: null,
    referralReference: null,
  };

  it('rejects a deadline before the medical instruction', () => {
    expect(
      validateMedicalRestrictionFollowUp({ ...valid, dueOn: '2026-01-09' }),
    ).toContainEqual(expect.objectContaining({ field: 'due_on' }));
  });

  it('accepts a deadline on the same day as the medical instruction', () => {
    expect(
      validateMedicalRestrictionFollowUp({
        ...valid,
        dueOn: valid.issuedOn,
      }),
    ).toEqual([]);
  });

  it('does not require closure data while the action is in progress', () => {
    expect(validateMedicalRestrictionFollowUp(valid)).toEqual([]);
  });

  it('requires implementation evidence before marking the action implemented', () => {
    expect(
      validateMedicalRestrictionFollowUp({
        ...valid,
        status: MedicalRestrictionStatus.IMPLEMENTED,
      }).map((error) => error.field),
    ).toEqual(expect.arrayContaining(['implemented_on', 'result']));
  });

  it('requires referral traceability when a referral is registered', () => {
    expect(
      validateMedicalRestrictionFollowUp({
        ...valid,
        referralType: 'qualification_board',
      }).map((error) => error.field),
    ).toEqual(
      expect.arrayContaining(['referral_filed_on', 'referral_reference']),
    );
  });

  it('requires follow-up before closing and accepts a fully documented closure', () => {
    const closed = {
      ...valid,
      status: MedicalRestrictionStatus.CLOSED,
      implementedOn: '2026-01-18',
      result: 'Puesto ajustado y verificado.',
    };
    expect(
      validateMedicalRestrictionFollowUp(closed).map((error) => error.field),
    ).toContain('follow_up_on');
    expect(
      validateMedicalRestrictionFollowUp({
        ...closed,
        followUpOn: '2026-01-25',
      }),
    ).toEqual([]);
  });
});
