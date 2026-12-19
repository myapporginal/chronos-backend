import { ValidationException } from '@common/exceptions/validation.exception';
import { AnnualPlan } from '../entities/annual-plan.entity';
import { AnnualPlanStatus } from '../types/annual-plan.types';

export function validateAnnualPlanActivityDates(
  year: number,
  startDate: string,
  dueDate: string,
  message = 'Las fechas deben estar ordenadas y pertenecer al año del plan.',
): void {
  if (
    startDate > dueDate ||
    !startDate.startsWith(`${year}-`) ||
    !dueDate.startsWith(`${year}-`)
  ) {
    throw new ValidationException([{ field: 'due_date', message }]);
  }
}

export function openAnnualPlanRevision(
  plan: AnnualPlan,
  actorId: string,
): void {
  if (plan.status === AnnualPlanStatus.ACCEPTED) {
    plan.currentVersion += 1;
    plan.status = AnnualPlanStatus.DRAFT;
  }
  plan.updatedBy = actorId;
}
