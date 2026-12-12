import {
  evaluateOccupationalMedicineWorkflow,
  validateOccupationalMedicineActivity,
} from './occupational-medicine-policy';
import {
  OccupationalMedicineActivityStatus,
  OccupationalMedicineSourceType,
} from '../occupational-medicine.types';

describe('validateOccupationalMedicineActivity', () => {
  const planned = {
    year: 2026,
    sourceType: OccupationalMedicineSourceType.HEALTH_DIAGNOSIS,
    sourceId: 'priority-1',
    plannedOn: '2026-06-10',
    status: OccupationalMedicineActivityStatus.PLANNED,
    executedOn: null,
    result: null,
    hasOwnEvidence: false,
    hasLinkedEvidence: false,
  };

  it('requires a diagnosis priority or priority risk as the source', () => {
    expect(
      validateOccupationalMedicineActivity({
        ...planned,
        sourceId: null,
      }),
    ).toContainEqual({
      field: 'source_id',
      message: 'Selecciona la prioridad o el riesgo que origina la actividad.',
    });
  });

  it('requires result, execution date and evidence before completion', () => {
    expect(
      validateOccupationalMedicineActivity({
        ...planned,
        status: OccupationalMedicineActivityStatus.COMPLETED,
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'executed_on' }),
        expect.objectContaining({ field: 'result' }),
        expect.objectContaining({ field: 'evidence' }),
      ]),
    );
  });

  it('accepts linked evidence without requiring a duplicate upload', () => {
    expect(
      validateOccupationalMedicineActivity({
        ...planned,
        status: OccupationalMedicineActivityStatus.COMPLETED,
        executedOn: '2026-06-10',
        result:
          'Participaron las áreas priorizadas y se acordó seguimiento trimestral.',
        hasLinkedEvidence: true,
      }),
    ).toEqual([]);
  });

  it('keeps planned and execution dates inside the selected year', () => {
    expect(
      validateOccupationalMedicineActivity({
        ...planned,
        plannedOn: '2027-01-02',
      }),
    ).toContainEqual(
      expect.objectContaining({
        field: 'planned_on',
      }),
    );
  });

  it('rejects an execution outside the year or before its planned date', () => {
    expect(
      validateOccupationalMedicineActivity({
        ...planned,
        status: OccupationalMedicineActivityStatus.COMPLETED,
        plannedOn: '2026-06-10',
        executedOn: '2025-06-11',
        result: 'Actividad ejecutada.',
        hasOwnEvidence: true,
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'executed_on',
          message: 'La fecha de ejecución debe pertenecer a la vigencia.',
        }),
        expect.objectContaining({
          field: 'executed_on',
          message: 'La ejecución no puede ser anterior a la fecha programada.',
        }),
      ]),
    );
  });
});

describe('evaluateOccupationalMedicineWorkflow', () => {
  it('asks for a source before an activity can be planned', () => {
    expect(
      evaluateOccupationalMedicineWorkflow({
        sourceCount: 0,
        activities: [],
        today: '2026-07-01',
      }).nextAction,
    ).toBe('review_sources');
  });

  it('asks to plan the first activity when sources are available', () => {
    expect(
      evaluateOccupationalMedicineWorkflow({
        sourceCount: 1,
        activities: [],
        today: '2026-07-01',
      }).nextAction,
    ).toBe('plan_activity');
  });

  it('guides the user to the overdue execution first', () => {
    expect(
      evaluateOccupationalMedicineWorkflow({
        sourceCount: 2,
        activities: [
          {
            id: 'activity-1',
            plannedOn: '2026-06-01',
            status: OccupationalMedicineActivityStatus.PLANNED,
          },
        ],
        today: '2026-07-01',
      }),
    ).toEqual({
      nextAction: 'record_execution',
      total: 1,
      planned: 1,
      completed: 0,
      overdue: 1,
      completionPercentage: 0,
    });
  });

  it('reports a completed annual route without declaring legal compliance', () => {
    expect(
      evaluateOccupationalMedicineWorkflow({
        sourceCount: 1,
        activities: [
          {
            id: 'activity-1',
            plannedOn: '2026-06-01',
            status: OccupationalMedicineActivityStatus.COMPLETED,
          },
        ],
        today: '2026-07-01',
      }).nextAction,
    ).toBe('documented');
  });

  it('keeps a future planned activity in follow-up', () => {
    expect(
      evaluateOccupationalMedicineWorkflow({
        sourceCount: 1,
        activities: [
          {
            id: 'activity-1',
            plannedOn: '2026-08-01',
            status: OccupationalMedicineActivityStatus.PLANNED,
          },
        ],
        today: '2026-07-01',
      }).nextAction,
    ).toBe('follow_up');
  });

  it('does not mark an activity due today as overdue', () => {
    expect(
      evaluateOccupationalMedicineWorkflow({
        sourceCount: 1,
        activities: [
          {
            id: 'activity-1',
            plannedOn: '2026-07-01',
            status: OccupationalMedicineActivityStatus.PLANNED,
          },
        ],
        today: '2026-07-01',
      }),
    ).toEqual({
      nextAction: 'follow_up',
      total: 1,
      planned: 1,
      completed: 0,
      overdue: 0,
      completionPercentage: 0,
    });
  });

  it('calculates progress using only active activities', () => {
    expect(
      evaluateOccupationalMedicineWorkflow({
        sourceCount: 1,
        activities: [
          {
            id: 'activity-1',
            plannedOn: '2026-07-01',
            status: OccupationalMedicineActivityStatus.COMPLETED,
          },
          {
            id: 'activity-2',
            plannedOn: '2026-08-01',
            status: OccupationalMedicineActivityStatus.PLANNED,
          },
          {
            id: 'activity-3',
            plannedOn: '2026-05-01',
            status: OccupationalMedicineActivityStatus.CANCELLED,
          },
        ],
        today: '2026-07-01',
      }),
    ).toEqual({
      nextAction: 'follow_up',
      total: 2,
      planned: 1,
      completed: 1,
      overdue: 0,
      completionPercentage: 50,
    });
  });

  it('returns zero progress when every registered activity was cancelled', () => {
    expect(
      evaluateOccupationalMedicineWorkflow({
        sourceCount: 1,
        activities: [
          {
            id: 'activity-1',
            plannedOn: '2026-05-01',
            status: OccupationalMedicineActivityStatus.CANCELLED,
          },
        ],
        today: '2026-07-01',
      }),
    ).toEqual({
      nextAction: 'plan_activity',
      total: 0,
      planned: 0,
      completed: 0,
      overdue: 0,
      completionPercentage: 0,
    });
  });
});
