import { ValidationException } from '@common/exceptions/validation.exception';
import { AnnualPlan } from '../entities/annual-plan.entity';
import { AnnualPlanStatus } from '../types/annual-plan.types';
import {
  openAnnualPlanRevision,
  validateAnnualPlanActivityDates,
} from './annual-plan-activity-policy';

describe('annual plan activity policy', () => {
  it('accepts ordered dates within the plan year', () => {
    expect(() =>
      validateAnnualPlanActivityDates(2026, '2026-01-01', '2026-12-31'),
    ).not.toThrow();
  });

  it('accepts an activity that starts and ends on the same day', () => {
    expect(() =>
      validateAnnualPlanActivityDates(2026, '2026-06-15', '2026-06-15'),
    ).not.toThrow();
  });

  it.each([
    ['dates in reverse order', '2026-12-31', '2026-01-01'],
    ['a start date outside the plan year', '2025-12-31', '2026-01-01'],
    ['a due date outside the plan year', '2026-12-31', '2027-01-01'],
  ])('rejects %s', (_case, startDate, dueDate) => {
    expect(() =>
      validateAnnualPlanActivityDates(2026, startDate, dueDate),
    ).toThrow(ValidationException);
  });

  it('opens a new draft version when an accepted plan changes', () => {
    const plan = Object.assign(new AnnualPlan(), {
      status: AnnualPlanStatus.ACCEPTED,
      currentVersion: 3,
      updatedBy: 'previous-user',
    });

    openAnnualPlanRevision(plan, 'current-user');

    expect(plan.status).toBe(AnnualPlanStatus.DRAFT);
    expect(plan.currentVersion).toBe(4);
    expect(plan.updatedBy).toBe('current-user');
  });

  it('keeps the version of a plan that is already a draft', () => {
    const plan = Object.assign(new AnnualPlan(), {
      status: AnnualPlanStatus.DRAFT,
      currentVersion: 3,
      updatedBy: 'previous-user',
    });

    openAnnualPlanRevision(plan, 'current-user');

    expect(plan.status).toBe(AnnualPlanStatus.DRAFT);
    expect(plan.currentVersion).toBe(3);
    expect(plan.updatedBy).toBe('current-user');
  });
});
