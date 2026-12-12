import {
  EmployeeEducationLevel,
  ReportedSex,
} from '@modules/organization-structure/employees/employee-demographics';
import {
  buildDemographicProfile,
  type DemographicWorker,
} from './demographic-profile.service';

describe('buildDemographicProfile', () => {
  const cutoffDate = '2026-12-31';

  it('includes employees and contractors active at the cutoff and excludes later entries', () => {
    const profile = buildDemographicProfile(
      [
        worker({ id: 'employee', workerType: 'employee' }),
        worker({ id: 'contractor', workerType: 'contractor' }),
        worker({ id: 'future', entryDate: '2027-01-01' }),
        worker({ id: 'former', exitDate: '2026-12-30' }),
        worker({ id: 'last-day', exitDate: cutoffDate }),
        worker({ id: 'first-day', entryDate: cutoffDate }),
      ],
      cutoffDate,
    );

    expect(profile.populationTotal).toBe(4);
    expect(profile.population.employee).toBe(3);
    expect(profile.population.contractor).toBe(1);
  });

  it('uses the exact birthday at the cutoff to separate adjacent age ranges', () => {
    const workers = [
      ...Array.from({ length: 5 }, (_, index) =>
        worker({ id: `birthday-${index}`, birthDate: '2000-06-15' }),
      ),
      ...Array.from({ length: 5 }, (_, index) =>
        worker({ id: `pending-${index}`, birthDate: '2000-06-16' }),
      ),
    ];

    const profile = buildDemographicProfile(workers, '2026-06-15');

    expect(bucket(profile, 'age', '26-35')?.count).toBe(5);
    expect(bucket(profile, 'age', '18-25')?.count).toBe(5);
  });

  it('calculates age and tenure at the frozen cutoff date', () => {
    const sameBand = Array.from({ length: 6 }, (_, index) =>
      worker({
        id: `worker-${index}`,
        birthDate: index === 0 ? '2000-12-31' : '2000-01-01',
        entryDate: index === 0 ? '2025-12-31' : '2026-12-31',
      }),
    );
    const profile = buildDemographicProfile(sameBand, cutoffDate);

    expect(bucket(profile, 'age', '26-35')?.count).toBe(6);
    expect(bucket(profile, 'tenure', '1-3')?.suppression).toBe('primary');
    expect(bucket(profile, 'tenure', 'less-than-1')?.suppression).toBe(
      'complementary',
    );
  });

  it('shows missing coverage without mixing it with prefer not to answer', () => {
    const profile = buildDemographicProfile(
      [
        worker({ reportedSex: null, educationLevel: null }),
        worker({
          id: 'explicit',
          reportedSex: ReportedSex.PREFER_NOT_TO_ANSWER,
          educationLevel: EmployeeEducationLevel.PREFER_NOT_TO_ANSWER,
        }),
      ],
      cutoffDate,
    );

    expect(dimension(profile, 'reported-sex').coverage).toEqual({
      complete: false,
      percentage: null,
      missingCount: null,
      suppression: 'primary',
    });
    expect(dimension(profile, 'education').coverage.complete).toBe(false);
    expect(
      bucket(profile, 'reported-sex', 'prefer-not-to-answer')?.suppression,
    ).toBe('primary');
  });

  it('applies primary and complementary suppression so totals cannot reveal small groups', () => {
    const workers = [
      ...Array.from({ length: 3 }, (_, index) =>
        worker({ id: `small-${index}`, reportedSex: ReportedSex.FEMALE }),
      ),
      ...Array.from({ length: 7 }, (_, index) =>
        worker({ id: `large-${index}`, reportedSex: ReportedSex.MALE }),
      ),
    ];

    const profile = buildDemographicProfile(workers, cutoffDate);
    const groups = dimension(profile, 'reported-sex').buckets;

    expect(groups.find((item) => item.key === 'female')).toMatchObject({
      count: null,
      suppression: 'primary',
    });
    expect(groups.find((item) => item.key === 'male')).toMatchObject({
      count: null,
      suppression: 'complementary',
    });
  });

  it('keeps groups of five visible and reports complete coverage', () => {
    const profile = buildDemographicProfile(
      Array.from({ length: 5 }, (_, index) =>
        worker({ id: `worker-${index}` }),
      ),
      cutoffDate,
    );

    expect(dimension(profile, 'reported-sex').coverage).toEqual({
      complete: true,
      percentage: 100,
      missingCount: 0,
      suppression: 'none',
    });
    expect(bucket(profile, 'reported-sex', 'female')).toMatchObject({
      count: 5,
      percentage: 100,
      suppression: 'none',
    });
  });

  it('reports exact coverage only when at least five records are missing', () => {
    const profile = buildDemographicProfile(
      [
        ...Array.from({ length: 5 }, (_, index) =>
          worker({ id: `missing-${index}`, birthDate: null }),
        ),
        ...Array.from({ length: 5 }, (_, index) =>
          worker({ id: `complete-${index}` }),
        ),
      ],
      cutoffDate,
    );

    expect(dimension(profile, 'age').coverage).toEqual({
      complete: false,
      percentage: 50,
      missingCount: 5,
      suppression: 'none',
    });
  });

  it('returns zero coverage and no buckets for an empty population', () => {
    const profile = buildDemographicProfile([], cutoffDate);

    expect(profile.populationTotal).toBe(0);
    expect(dimension(profile, 'age').coverage.percentage).toBe(0);
    expect(dimension(profile, 'age').buckets).toEqual([]);
  });

  it('suppresses the smallest visible complement and keeps other totals usable', () => {
    const profile = buildDemographicProfile(
      [
        worker({ id: 'protected', reportedSex: ReportedSex.INTERSEX }),
        ...Array.from({ length: 5 }, (_, index) =>
          worker({ id: `female-${index}`, reportedSex: ReportedSex.FEMALE }),
        ),
        ...Array.from({ length: 6 }, (_, index) =>
          worker({ id: `male-${index}`, reportedSex: ReportedSex.MALE }),
        ),
      ],
      cutoffDate,
    );

    expect(bucket(profile, 'reported-sex', 'female')?.suppression).toBe(
      'complementary',
    );
    expect(bucket(profile, 'reported-sex', 'male')).toMatchObject({
      count: 6,
      percentage: 50,
      suppression: 'none',
    });
  });

  it('uses a stable key order when visible complements have the same size', () => {
    const profile = buildDemographicProfile(
      [
        worker({ id: 'protected', reportedSex: ReportedSex.INTERSEX }),
        ...Array.from({ length: 5 }, (_, index) =>
          worker({ id: `female-${index}`, reportedSex: ReportedSex.FEMALE }),
        ),
        ...Array.from({ length: 5 }, (_, index) =>
          worker({ id: `male-${index}`, reportedSex: ReportedSex.MALE }),
        ),
      ],
      cutoffDate,
    );

    expect(bucket(profile, 'reported-sex', 'female')?.suppression).toBe(
      'complementary',
    );
    expect(bucket(profile, 'reported-sex', 'male')?.suppression).toBe('none');
  });

  it('classifies every age and tenure range and preserves dynamic labels', () => {
    const cases = [
      ['2010-01-01', '2026-12-31', 'under-18', 'less-than-1'],
      ['2005-01-01', '2025-01-01', '18-25', '1-3'],
      ['1995-01-01', '2022-01-01', '26-35', '4-5'],
      ['1985-01-01', '2018-01-01', '36-45', '6-10'],
      ['1975-01-01', '2010-01-01', '46-55', 'more-than-10'],
      ['1965-01-01', '2010-01-01', '56-65', 'more-than-10'],
      ['1950-01-01', '2010-01-01', '66-plus', 'more-than-10'],
    ] as const;
    const workers = cases.flatMap(([birthDate, entryDate], caseIndex) =>
      Array.from({ length: 5 }, (_, index) =>
        worker({
          id: `case-${caseIndex}-${index}`,
          birthDate,
          entryDate,
          positionName:
            caseIndex === 0 ? 'Operación crítica' : 'Administración',
          workCenterName: caseIndex === 0 ? 'Sede Norte' : 'Sede Principal',
        }),
      ),
    );
    const profile = buildDemographicProfile(workers, cutoffDate);

    for (const [, , ageKey] of cases)
      expect(bucket(profile, 'age', ageKey)?.count).toBe(5);
    expect(bucket(profile, 'tenure', 'less-than-1')?.count).toBe(5);
    expect(bucket(profile, 'tenure', '1-3')?.count).toBe(5);
    expect(bucket(profile, 'tenure', '4-5')?.count).toBe(5);
    expect(bucket(profile, 'tenure', '6-10')?.count).toBe(5);
    expect(bucket(profile, 'tenure', 'more-than-10')?.count).toBe(15);
    expect(bucket(profile, 'position', 'operacion-critica')?.label).toBe(
      'Operación crítica',
    );
    expect(bucket(profile, 'work-center', 'sede-norte')?.label).toBe(
      'Sede Norte',
    );
  });
});

function worker(overrides: Partial<DemographicWorker> = {}): DemographicWorker {
  return {
    id: 'worker',
    birthDate: '1990-01-01',
    reportedSex: ReportedSex.FEMALE,
    educationLevel: EmployeeEducationLevel.UNIVERSITY,
    entryDate: '2020-01-01',
    exitDate: null,
    workerType: 'employee',
    positionName: 'Analista',
    workCenterName: 'Principal',
    ...overrides,
  };
}

function dimension(
  profile: ReturnType<typeof buildDemographicProfile>,
  key: string,
) {
  return profile.dimensions.find((item) => item.key === key)!;
}

function bucket(
  profile: ReturnType<typeof buildDemographicProfile>,
  dimensionKey: string,
  bucketKey: string,
) {
  return dimension(profile, dimensionKey).buckets.find(
    (item) => item.key === bucketKey,
  );
}
