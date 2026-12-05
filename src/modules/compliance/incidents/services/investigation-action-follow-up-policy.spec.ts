import { ControlStatus } from '@modules/risk-management/common/utils/enums';
import { PlanActivityStatus } from '../../annual-plan/types/annual-plan.types';
import {
  InvestigationActionEffectiveness,
  InvestigationActionStatus,
} from '../types/work-event.types';
import {
  evaluateInvestigationActionFollowUp,
  projectInvestigationActionStatus,
} from './investigation-action-follow-up-policy';

describe('Investigation action follow-up policy', () => {
  it('requires an effectiveness result when completing an action', () => {
    const result = evaluateInvestigationActionFollowUp({
      currentStatus: InvestigationActionStatus.IN_PROGRESS,
      nextStatus: InvestigationActionStatus.COMPLETED,
      followedOn: '2026-12-05',
      today: '2026-12-05',
      note: 'La medida fue ejecutada y verificada en el área.',
      effectiveness: null,
    });

    expect(result.issues).toEqual([
      expect.objectContaining({ field: 'effectiveness' }),
    ]);
  });

  it('rejects future follow-up dates and effectiveness before completion', () => {
    const result = evaluateInvestigationActionFollowUp({
      currentStatus: InvestigationActionStatus.PENDING,
      nextStatus: InvestigationActionStatus.IN_PROGRESS,
      followedOn: '2026-12-06',
      today: '2026-12-05',
      note: 'Se inició la compra de los materiales requeridos.',
      effectiveness: InvestigationActionEffectiveness.PARTIALLY_EFFECTIVE,
    });

    expect(result.issues.map((issue) => issue.field)).toEqual([
      'followed_on',
      'effectiveness',
    ]);
  });

  it('accepts a completed action with a documented effectiveness result', () => {
    const result = evaluateInvestigationActionFollowUp({
      currentStatus: InvestigationActionStatus.IN_PROGRESS,
      nextStatus: InvestigationActionStatus.COMPLETED,
      followedOn: '2026-12-05',
      today: '2026-12-05',
      note: 'La verificación en campo confirmó la reducción de la exposición.',
      effectiveness: InvestigationActionEffectiveness.EFFECTIVE,
    });

    expect(result).toEqual({ issues: [] });
  });

  it('keeps follow-ups in chronological order', () => {
    const result = evaluateInvestigationActionFollowUp({
      currentStatus: InvestigationActionStatus.IN_PROGRESS,
      nextStatus: InvestigationActionStatus.IN_PROGRESS,
      followedOn: '2026-12-04',
      lastFollowedOn: '2026-12-05',
      today: '2026-12-05',
      note: 'Registro tardío de una actividad anterior.',
      effectiveness: null,
    });

    expect(result.issues).toEqual([
      expect.objectContaining({ field: 'followed_on' }),
    ]);
  });

  it('projects the master status to linked control and annual-plan records', () => {
    expect(
      projectInvestigationActionStatus(InvestigationActionStatus.PENDING),
    ).toEqual({
      controlStatus: ControlStatus.PENDING,
      planStatus: PlanActivityStatus.PLANNED,
    });
    expect(
      projectInvestigationActionStatus(InvestigationActionStatus.IN_PROGRESS),
    ).toEqual({
      controlStatus: ControlStatus.IN_PROGRESS,
      planStatus: PlanActivityStatus.IN_PROGRESS,
    });
    expect(
      projectInvestigationActionStatus(InvestigationActionStatus.COMPLETED),
    ).toEqual({
      controlStatus: ControlStatus.COMPLETED,
      planStatus: PlanActivityStatus.COMPLETED,
    });
  });
});
