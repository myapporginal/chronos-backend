import { resolveOperatingSchedule } from './operating-schedule-policy';

describe('Operating schedule policy', () => {
  const companySchedule = {
    id: 'company-schedule',
    workCenterId: null,
    timezone: 'America/Bogota',
    workingWeekdays: [1, 2, 3, 4, 5],
    startsAt: '08:00',
    endsAt: '17:00',
  };

  it('uses a work-center override when one exists', () => {
    const override = {
      ...companySchedule,
      id: 'center-schedule',
      workCenterId: 'center-1',
      workingWeekdays: [1, 2, 3, 4, 5, 6],
    };

    expect(
      resolveOperatingSchedule([companySchedule, override], 'center-1'),
    ).toEqual(
      expect.objectContaining({ id: 'center-schedule', inherited: false }),
    );
  });

  it('inherits the company schedule when the work center has no override', () => {
    expect(resolveOperatingSchedule([companySchedule], 'center-1')).toEqual(
      expect.objectContaining({ id: 'company-schedule', inherited: true }),
    );
  });

  it('keeps the legal due date usable when no operating schedule is configured', () => {
    expect(resolveOperatingSchedule([], 'center-1')).toBeNull();
  });
});
