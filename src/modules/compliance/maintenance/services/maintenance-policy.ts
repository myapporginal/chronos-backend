import {
  MaintenanceCalendarUnit,
  MaintenanceNextAction,
  MaintenancePlanProjection,
  MaintenancePlanSchedule,
  MaintenancePlanState,
  MaintenanceTriggerMode,
  MaintenanceWorkflowInput,
  MaintenanceWorkflowResult,
} from '../maintenance.types';

const DAY_MS = 86_400_000;
const CALENDAR_WARNING_DAYS = 30;
const METER_WARNING_RATIO = 0.1;

export function validateMaintenanceSchedule(
  schedule: MaintenancePlanSchedule,
): string[] {
  const errors: string[] = [];
  if (usesCalendar(schedule.triggerMode)) {
    if (!isPositive(schedule.calendarIntervalValue)) {
      errors.push('Define la frecuencia calendario.');
    }
    if (!schedule.calendarIntervalUnit) {
      errors.push('Define la unidad de la frecuencia calendario.');
    }
    if (!schedule.nextDueOn) {
      errors.push('Define la próxima fecha de mantenimiento.');
    }
  }
  if (usesMeter(schedule.triggerMode)) {
    if (!isPositive(schedule.meterInterval)) {
      errors.push('Define la frecuencia por uso.');
    }
    if (!schedule.meterUnit?.trim()) {
      errors.push('Define la unidad del medidor.');
    }
    if (!isNonNegative(schedule.nextDueMeter)) {
      errors.push('Define el próximo valor del medidor.');
    }
  }
  return errors;
}

export function calculateNextCalendarDue(
  performedOn: string,
  interval: number,
  unit: MaintenanceCalendarUnit,
): string {
  const date = parseDate(performedOn);
  if (unit === MaintenanceCalendarUnit.DAYS) {
    date.setUTCDate(date.getUTCDate() + interval);
  } else if (unit === MaintenanceCalendarUnit.WEEKS) {
    date.setUTCDate(date.getUTCDate() + interval * 7);
  } else if (unit === MaintenanceCalendarUnit.MONTHS) {
    addUtcMonthsClamped(date, interval);
  } else {
    addUtcMonthsClamped(date, interval * 12);
  }
  return formatDate(date);
}

export function maintenancePlanState(
  plan: MaintenancePlanProjection,
  today: string,
): MaintenancePlanState {
  if (!plan.isActive) return MaintenancePlanState.INACTIVE;
  if (isCalendarOverdue(plan, today) || isMeterOverdue(plan)) {
    return MaintenancePlanState.OVERDUE;
  }
  if (isCalendarDueSoon(plan, today) || isMeterDueSoon(plan)) {
    return MaintenancePlanState.DUE_SOON;
  }
  return MaintenancePlanState.CURRENT;
}

export function evaluateMaintenanceWorkflow(
  input: MaintenanceWorkflowInput,
): MaintenanceWorkflowResult {
  const states = input.plans.map((item) =>
    maintenancePlanState(item, input.today),
  );
  const activeStates = states.filter(
    (state) => state !== MaintenancePlanState.INACTIVE,
  );
  const overduePlans = countState(activeStates, MaintenancePlanState.OVERDUE);
  const dueSoonPlans = countState(activeStates, MaintenancePlanState.DUE_SOON);
  const currentPlans = countState(activeStates, MaintenancePlanState.CURRENT);

  return {
    nextAction: nextAction(
      input.activeAssetCount,
      activeStates.length,
      overduePlans,
      dueSoonPlans,
    ),
    totalPlans: activeStates.length,
    currentPlans,
    dueSoonPlans,
    overduePlans,
  };
}

function nextAction(
  activeAssetCount: number,
  activePlanCount: number,
  overduePlans: number,
  dueSoonPlans: number,
): MaintenanceNextAction {
  if (activeAssetCount === 0) return MaintenanceNextAction.REGISTER_ASSET;
  if (activePlanCount === 0) return MaintenanceNextAction.PLAN_MAINTENANCE;
  if (overduePlans > 0) return MaintenanceNextAction.RECORD_OVERDUE;
  if (dueSoonPlans > 0) return MaintenanceNextAction.FOLLOW_UP;
  return MaintenanceNextAction.CURRENT;
}

function usesCalendar(mode: MaintenanceTriggerMode): boolean {
  return mode !== MaintenanceTriggerMode.METER;
}

function usesMeter(mode: MaintenanceTriggerMode): boolean {
  return mode !== MaintenanceTriggerMode.CALENDAR;
}

function isPositive(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value > 0;
}

function isNonNegative(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 0;
}

function isCalendarOverdue(
  plan: MaintenancePlanProjection,
  today: string,
): boolean {
  return (
    usesCalendar(plan.triggerMode) &&
    Boolean(plan.nextDueOn) &&
    plan.nextDueOn! < today
  );
}

function isCalendarDueSoon(
  plan: MaintenancePlanProjection,
  today: string,
): boolean {
  if (!usesCalendar(plan.triggerMode) || !plan.nextDueOn) return false;
  const days =
    (parseDate(plan.nextDueOn).getTime() - parseDate(today).getTime()) / DAY_MS;
  return days >= 0 && days <= CALENDAR_WARNING_DAYS;
}

function isMeterOverdue(plan: MaintenancePlanProjection): boolean {
  return (
    usesMeter(plan.triggerMode) &&
    plan.assetCurrentMeter !== null &&
    plan.nextDueMeter !== null &&
    plan.assetCurrentMeter >= plan.nextDueMeter
  );
}

function isMeterDueSoon(plan: MaintenancePlanProjection): boolean {
  if (
    !usesMeter(plan.triggerMode) ||
    plan.assetCurrentMeter === null ||
    plan.nextDueMeter === null ||
    !isPositive(plan.meterInterval)
  ) {
    return false;
  }
  const remaining = plan.nextDueMeter - plan.assetCurrentMeter;
  return (
    remaining >= 0 && remaining <= plan.meterInterval * METER_WARNING_RATIO
  );
}

function countState(
  states: MaintenancePlanState[],
  state: MaintenancePlanState,
): number {
  return states.filter((item) => item === state).length;
}

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function formatDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function addUtcMonthsClamped(date: Date, months: number): void {
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
}
