export interface OperatingScheduleInput {
  id: string;
  workCenterId: string | null;
  timezone: string;
  workingWeekdays: number[];
  startsAt: string;
  endsAt: string;
}

export interface ResolvedOperatingSchedule extends OperatingScheduleInput {
  inherited: boolean;
}

export function resolveOperatingSchedule(
  schedules: OperatingScheduleInput[],
  workCenterId: string,
): ResolvedOperatingSchedule | null {
  const override = schedules.find(
    (schedule) => schedule.workCenterId === workCenterId,
  );
  if (override) return { ...override, inherited: false };

  const companySchedule = schedules.find(
    (schedule) => schedule.workCenterId === null,
  );
  return companySchedule ? { ...companySchedule, inherited: true } : null;
}
