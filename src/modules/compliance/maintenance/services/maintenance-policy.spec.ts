import {
  MaintenanceCalendarUnit,
  MaintenanceNextAction,
  MaintenancePlanProjection,
  MaintenancePlanState,
  MaintenanceTriggerMode,
} from '../maintenance.types';
import {
  calculateNextCalendarDue,
  evaluateMaintenanceWorkflow,
  maintenancePlanState,
  validateMaintenanceSchedule,
} from './maintenance-policy';

const plan = (
  overrides: Partial<MaintenancePlanProjection> = {},
): MaintenancePlanProjection => ({
  triggerMode: MaintenanceTriggerMode.CALENDAR,
  calendarIntervalValue: 1,
  calendarIntervalUnit: MaintenanceCalendarUnit.MONTHS,
  meterInterval: null,
  meterUnit: null,
  nextDueOn: '2026-03-31',
  nextDueMeter: null,
  isActive: true,
  assetCurrentMeter: null,
  ...overrides,
});

describe('maintenance policy', () => {
  it('rejects incomplete trigger configurations', () => {
    expect(
      validateMaintenanceSchedule(
        plan({ calendarIntervalValue: null, calendarIntervalUnit: null }),
      ),
    ).toContain('Define la frecuencia calendario.');
    expect(
      validateMaintenanceSchedule(
        plan({
          triggerMode: MaintenanceTriggerMode.METER,
          calendarIntervalValue: null,
          calendarIntervalUnit: null,
          meterInterval: 250,
          meterUnit: null,
          nextDueOn: null,
          nextDueMeter: 1000,
        }),
      ),
    ).toContain('Define la unidad del medidor.');
    expect(validateMaintenanceSchedule(plan({ nextDueOn: null }))).toContain(
      'Define la próxima fecha de mantenimiento.',
    );
    expect(validateMaintenanceSchedule(plan())).toEqual([]);
    expect(
      validateMaintenanceSchedule(
        plan({
          triggerMode: MaintenanceTriggerMode.METER,
          calendarIntervalValue: null,
          calendarIntervalUnit: null,
          meterInterval: 250,
          meterUnit: 'horas',
          nextDueOn: null,
          nextDueMeter: 1000,
        }),
      ),
    ).toEqual([]);
  });

  it('requires both conditions when whichever happens first is selected', () => {
    expect(
      validateMaintenanceSchedule(
        plan({
          triggerMode: MaintenanceTriggerMode.WHICHEVER_FIRST,
          meterInterval: null,
          meterUnit: null,
          nextDueMeter: null,
        }),
      ),
    ).toEqual([
      'Define la frecuencia por uso.',
      'Define la unidad del medidor.',
      'Define el próximo valor del medidor.',
    ]);
  });

  it('rejects non-finite and zero frequencies but accepts a zero meter baseline', () => {
    expect(validateMaintenanceSchedule(plan({ calendarIntervalValue: 0 }))).toContain(
      'Define la frecuencia calendario.',
    );
    expect(validateMaintenanceSchedule(plan({ calendarIntervalValue: Number.NaN }))).toContain(
      'Define la frecuencia calendario.',
    );
    expect(
      validateMaintenanceSchedule(plan({ calendarIntervalValue: Number.POSITIVE_INFINITY })),
    ).toContain('Define la frecuencia calendario.');
    expect(
      validateMaintenanceSchedule(
        plan({
          triggerMode: MaintenanceTriggerMode.METER,
          calendarIntervalValue: null,
          calendarIntervalUnit: null,
          meterInterval: 250,
          meterUnit: 'horas',
          nextDueOn: null,
          nextDueMeter: 0,
        }),
      ),
    ).toEqual([]);
  });

  it('advances month and year intervals without overflowing the last day', () => {
    expect(
      calculateNextCalendarDue('2026-01-01', 10, MaintenanceCalendarUnit.DAYS),
    ).toBe('2026-01-11');
    expect(
      calculateNextCalendarDue('2026-01-01', 2, MaintenanceCalendarUnit.WEEKS),
    ).toBe('2026-01-15');
    expect(
      calculateNextCalendarDue('2026-01-31', 1, MaintenanceCalendarUnit.MONTHS),
    ).toBe('2026-02-28');
    expect(
      calculateNextCalendarDue('2024-02-29', 1, MaintenanceCalendarUnit.YEARS),
    ).toBe('2025-02-28');
  });

  it('marks a plan overdue when either configured trigger has elapsed', () => {
    expect(maintenancePlanState(plan(), '2026-04-01')).toBe(
      MaintenancePlanState.OVERDUE,
    );
    expect(
      maintenancePlanState(
        plan({
          triggerMode: MaintenanceTriggerMode.WHICHEVER_FIRST,
          meterInterval: 250,
          meterUnit: 'horas',
          nextDueMeter: 1000,
          assetCurrentMeter: 1000,
          nextDueOn: '2026-12-31',
        }),
        '2026-04-01',
      ),
    ).toBe(MaintenancePlanState.OVERDUE);
  });

  it('marks calendar and meter plans as due soon before their threshold', () => {
    expect(maintenancePlanState(plan(), '2026-03-10')).toBe(
      MaintenancePlanState.DUE_SOON,
    );
    expect(
      maintenancePlanState(
        plan({
          triggerMode: MaintenanceTriggerMode.METER,
          calendarIntervalValue: null,
          calendarIntervalUnit: null,
          meterInterval: 500,
          meterUnit: 'horas',
          nextDueOn: null,
          nextDueMeter: 2000,
          assetCurrentMeter: 1960,
        }),
        '2026-03-10',
      ),
    ).toBe(MaintenancePlanState.DUE_SOON);
    expect(maintenancePlanState(plan({ isActive: false }), '2026-03-10')).toBe(
      MaintenancePlanState.INACTIVE,
    );
    expect(maintenancePlanState(plan({ nextDueOn: '2026-12-31' }), '2026-03-10')).toBe(
      MaintenancePlanState.CURRENT,
    );
  });

  it('respects due-soon boundaries and ignores triggers not selected by the plan', () => {
    expect(maintenancePlanState(plan({ nextDueOn: '2026-03-10' }), '2026-03-10')).toBe(
      MaintenancePlanState.DUE_SOON,
    );
    expect(maintenancePlanState(plan({ nextDueOn: '2026-04-09' }), '2026-03-10')).toBe(
      MaintenancePlanState.DUE_SOON,
    );
    expect(maintenancePlanState(plan({ nextDueOn: '2026-04-10' }), '2026-03-10')).toBe(
      MaintenancePlanState.CURRENT,
    );
    expect(
      maintenancePlanState(
        plan({
          triggerMode: MaintenanceTriggerMode.METER,
          calendarIntervalValue: null,
          calendarIntervalUnit: null,
          meterInterval: 500,
          meterUnit: 'horas',
          nextDueOn: '2026-03-01',
          nextDueMeter: 2000,
          assetCurrentMeter: 1950,
        }),
        '2026-03-10',
      ),
    ).toBe(MaintenancePlanState.DUE_SOON);
    expect(
      maintenancePlanState(
        plan({
          triggerMode: MaintenanceTriggerMode.METER,
          calendarIntervalValue: null,
          calendarIntervalUnit: null,
          meterInterval: 500,
          meterUnit: 'horas',
          nextDueOn: null,
          nextDueMeter: 2000,
          assetCurrentMeter: 1949,
        }),
        '2026-03-10',
      ),
    ).toBe(MaintenancePlanState.CURRENT);
    expect(
      maintenancePlanState(
        plan({
          triggerMode: MaintenanceTriggerMode.CALENDAR,
          meterInterval: 500,
          meterUnit: 'horas',
          nextDueOn: '2026-12-31',
          nextDueMeter: 1000,
          assetCurrentMeter: 1000,
        }),
        '2026-03-10',
      ),
    ).toBe(MaintenancePlanState.CURRENT);
  });

  it('prioritizes the next action from inventory through overdue work', () => {
    expect(
      evaluateMaintenanceWorkflow({
        activeAssetCount: 0,
        plans: [],
        today: '2026-03-10',
      }).nextAction,
    ).toBe(MaintenanceNextAction.REGISTER_ASSET);
    expect(
      evaluateMaintenanceWorkflow({
        activeAssetCount: 1,
        plans: [],
        today: '2026-03-10',
      }).nextAction,
    ).toBe(MaintenanceNextAction.PLAN_MAINTENANCE);
    expect(
      evaluateMaintenanceWorkflow({
        activeAssetCount: 1,
        plans: [plan({ nextDueOn: '2026-03-01' })],
        today: '2026-03-10',
      }).nextAction,
    ).toBe(MaintenanceNextAction.RECORD_OVERDUE);
    expect(
      evaluateMaintenanceWorkflow({
        activeAssetCount: 1,
        plans: [plan()],
        today: '2026-03-10',
      }).nextAction,
    ).toBe(MaintenanceNextAction.FOLLOW_UP);
    expect(
      evaluateMaintenanceWorkflow({
        activeAssetCount: 1,
        plans: [plan({ nextDueOn: '2026-12-31' }), plan({ isActive: false })],
        today: '2026-03-10',
      }),
    ).toMatchObject({
      nextAction: MaintenanceNextAction.CURRENT,
      totalPlans: 1,
      currentPlans: 1,
      dueSoonPlans: 0,
      overduePlans: 0,
    });
  });
});
