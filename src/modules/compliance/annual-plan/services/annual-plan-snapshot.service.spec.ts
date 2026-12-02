import { AnnualPlanSnapshotService } from './annual-plan-snapshot.service';

describe('AnnualPlanSnapshotService', () => {
  const service = new AnnualPlanSnapshotService();

  it('produces the same hash for the same accepted content', () => {
    const snapshot = {
      company: { name: 'Chronos SAS', nit: '900123456' },
      plan: {
        year: 2026,
        version: 1,
        general_objective: 'Prevenir',
        general_goal: 'Ejecutar',
      },
      representative: {
        full_name: 'Jean Valencia',
        document_number: '123',
        job_title: 'Gerente',
      },
      activities: [],
    };

    expect(service.hash(snapshot)).toBe(service.hash(snapshot));
    expect(service.hash(snapshot)).toHaveLength(64);
  });
});
