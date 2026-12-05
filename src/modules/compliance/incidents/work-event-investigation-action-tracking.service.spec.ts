import { ValidationException } from '@common/exceptions/validation.exception';
import { DataSource, Repository } from 'typeorm';
import { AnnualPlanActivity } from '../annual-plan/entities/annual-plan-activity.entity';
import { AnnualPlan } from '../annual-plan/entities/annual-plan.entity';
import { ControlMeasure } from '@modules/risk-management/control-measures/control-measure.entity';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import { InvestigationAction } from './entities/investigation-action.entity';
import {
  InvestigationActionStatus,
  InvestigationStatus,
} from './types/work-event.types';
import { WorkEventInvestigationActionTrackingService } from './work-event-investigation-action-tracking.service';

describe('WorkEventInvestigationActionTrackingService', () => {
  const action = Object.assign(new InvestigationAction(), {
    id: 'ec3ad0a8-e911-4f67-9f27-8cc8e1018c92',
    status: InvestigationActionStatus.PENDING,
    dueOn: '2026-12-20',
    controlMeasureId: null,
    annualPlanActivityId: null,
    investigation: {
      status: InvestigationStatus.CLOSED,
      eventId: 'de697b87-b63b-451e-b868-a1effb6cb536',
      companyId: '4fc76393-4af5-4f19-a088-265bc180161d',
    },
  });
  let service: WorkEventInvestigationActionTrackingService;
  let transaction: jest.Mock;

  beforeEach(() => {
    transaction = jest.fn();
    service = new WorkEventInvestigationActionTrackingService(
      {
        findOne: jest.fn(async () => action),
      } as unknown as Repository<InvestigationAction>,
      {} as Repository<RiskAssessment>,
      {} as Repository<ControlMeasure>,
      {} as Repository<AnnualPlan>,
      {} as Repository<AnnualPlanActivity>,
      { transaction } as unknown as DataSource,
      {} as never,
    );
  });

  it('rejects an incomplete completion before opening a transaction', async () => {
    await expect(
      service.recordFollowUp(
        action.investigation.companyId,
        '84d410a2-7b6a-4dc7-a1f0-45d12537706e',
        action.investigation.eventId,
        action.id,
        {
          status: InvestigationActionStatus.COMPLETED,
          followedOn: '2026-12-05',
          note: 'La medida fue ejecutada.',
        },
      ),
    ).rejects.toBeInstanceOf(ValidationException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('requires a risk and hierarchy when creating a linked control', async () => {
    await expect(
      service.linkControlMeasure(
        action.investigation.companyId,
        '84d410a2-7b6a-4dc7-a1f0-45d12537706e',
        action.investigation.eventId,
        action.id,
        {},
      ),
    ).rejects.toBeInstanceOf(ValidationException);
    expect(transaction).not.toHaveBeenCalled();
  });
});
