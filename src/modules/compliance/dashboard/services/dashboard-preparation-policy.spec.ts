import { StandardPreparationStatus as Status } from '../../cycles/types/compliance-cycle.types';
import {
  committeePreparation,
  investigationPreparation,
  medicalEvaluationPreparation,
  medicalRestrictionPreparation,
  payrollPreparation,
  preparationFromValue,
  reportPreparation,
  responsiblePreparation,
  riskPreparation,
  statusFromFacts,
  workflowPreparation,
} from './dashboard-preparation-policy';

describe('dashboard preparation policy', () => {
  it.each([
    [false, false, Status.NOT_STARTED],
    [true, false, Status.IN_PROGRESS],
    [false, true, Status.READY_FOR_REVIEW],
  ])('maps started=%s ready=%s', (started, ready, expected) => {
    expect(statusFromFacts(started, ready)).toBe(expected);
  });

  it('normalizes only supported preparation values', () => {
    expect(preparationFromValue('ready_for_review')).toBe(
      Status.READY_FOR_REVIEW,
    );
    expect(preparationFromValue('in_progress')).toBe(Status.IN_PROGRESS);
    expect(preparationFromValue('unknown')).toBe(Status.NOT_STARTED);
  });

  it('derives responsible and payroll boundaries', () => {
    expect(
      responsiblePreparation({
        hasProfile: false,
        completionPercentage: 0,
        status: 'empty',
      }),
    ).toBe(Status.NOT_STARTED);
    expect(
      responsiblePreparation({
        hasProfile: true,
        completionPercentage: 0,
        status: 'partial',
      }),
    ).toBe(Status.IN_PROGRESS);
    expect(
      responsiblePreparation({
        hasProfile: false,
        completionPercentage: 1,
        status: 'partial',
      }),
    ).toBe(Status.IN_PROGRESS);
    expect(
      responsiblePreparation({
        hasProfile: false,
        completionPercentage: 100,
        status: 'ready_for_review',
      }),
    ).toBe(Status.READY_FOR_REVIEW);
    expect(payrollPreparation([])).toBe(Status.NOT_STARTED);
    expect(payrollPreparation(['missing'])).toBe(Status.NOT_STARTED);
    expect(payrollPreparation(['incomplete'])).toBe(Status.IN_PROGRESS);
    expect(payrollPreparation(['evidence_registered'])).toBe(
      Status.READY_FOR_REVIEW,
    );
  });

  it('requires complete medical coverage without overdue records', () => {
    expect(
      medicalEvaluationPreparation({
        activeWorkerCount: 0,
        evaluatedWorkerCount: 0,
        overdueCount: 0,
      }),
    ).toBe(Status.NOT_STARTED);
    expect(
      medicalEvaluationPreparation({
        activeWorkerCount: 1,
        evaluatedWorkerCount: 1,
        overdueCount: 0,
      }),
    ).toBe(Status.READY_FOR_REVIEW);
    expect(
      medicalEvaluationPreparation({
        activeWorkerCount: 2,
        evaluatedWorkerCount: 1,
        overdueCount: 0,
      }),
    ).toBe(Status.IN_PROGRESS);
    expect(
      medicalEvaluationPreparation({
        activeWorkerCount: 2,
        evaluatedWorkerCount: 2,
        overdueCount: 0,
      }),
    ).toBe(Status.READY_FOR_REVIEW);
    expect(
      medicalRestrictionPreparation({ total: 0, pending: 0, overdue: 0 }, 1),
    ).toBe(Status.READY_FOR_REVIEW);
    expect(
      medicalRestrictionPreparation({ total: 0, pending: 0, overdue: 0 }, 0),
    ).toBe(Status.NOT_STARTED);
    expect(
      medicalRestrictionPreparation({ total: 1, pending: 0, overdue: 0 }, 0),
    ).toBe(Status.READY_FOR_REVIEW);
    expect(
      medicalRestrictionPreparation({ total: 1, pending: 1, overdue: 0 }, 1),
    ).toBe(Status.IN_PROGRESS);
    expect(
      medicalRestrictionPreparation({ total: 1, pending: 0, overdue: 1 }, 1),
    ).toBe(Status.IN_PROGRESS);
  });

  it('requires both the risk matrix and controls', () => {
    expect(riskPreparation(0, 0)).toBe(Status.NOT_STARTED);
    expect(riskPreparation(0, 1)).toBe(Status.NOT_STARTED);
    expect(riskPreparation(1, 0)).toBe(Status.IN_PROGRESS);
    expect(riskPreparation(1, 1)).toBe(Status.READY_FOR_REVIEW);
    expect(workflowPreparation(0, 'create', 'current')).toBe(
      Status.NOT_STARTED,
    );
    expect(workflowPreparation(1, 'follow_up', 'current')).toBe(
      Status.IN_PROGRESS,
    );
    expect(workflowPreparation(1, 'current', 'current')).toBe(
      Status.READY_FOR_REVIEW,
    );
  });

  it('requires formed and operational committees', () => {
    const complete = {
      status: 'formed',
      meetings: [{ status: 'held', minutes: [{}] }],
      trainings: [{}],
      reports: [{}],
    };
    expect(committeePreparation([])).toBe(Status.NOT_STARTED);
    expect(committeePreparation([{ ...complete, status: 'draft' }])).toBe(
      Status.IN_PROGRESS,
    );
    expect(
      committeePreparation([
        { ...complete, meetings: [{ status: 'scheduled', minutes: [{}] }] },
      ]),
    ).toBe(Status.IN_PROGRESS);
    expect(
      committeePreparation([
        { ...complete, meetings: [{ status: 'held', minutes: [] }] },
      ]),
    ).toBe(Status.IN_PROGRESS);
    expect(committeePreparation([{ ...complete, trainings: [] }])).toBe(
      Status.IN_PROGRESS,
    );
    expect(committeePreparation([{ ...complete, reports: [] }])).toBe(
      Status.IN_PROGRESS,
    );
    expect(committeePreparation([complete])).toBe(Status.READY_FOR_REVIEW);
  });

  it('distinguishes report and investigation readiness', () => {
    expect(
      reportPreparation({
        hasLegalCalendar: false,
        scheduleCount: 0,
        events: [],
      }),
    ).toBe(Status.NOT_STARTED);
    expect(
      reportPreparation({
        hasLegalCalendar: true,
        scheduleCount: 0,
        events: [],
      }),
    ).toBe(Status.IN_PROGRESS);
    expect(
      reportPreparation({
        hasLegalCalendar: true,
        scheduleCount: 1,
        events: [],
      }),
    ).toBe(Status.READY_FOR_REVIEW);
    expect(
      reportPreparation({
        hasLegalCalendar: false,
        scheduleCount: 1,
        events: [{ reportDueOn: '2026-01-02', reportCount: 1 }],
      }),
    ).toBe(Status.IN_PROGRESS);
    expect(
      reportPreparation({
        hasLegalCalendar: true,
        scheduleCount: 1,
        events: [{ reportDueOn: '2026-01-02', reportCount: 0 }],
      }),
    ).toBe(Status.IN_PROGRESS);
    expect(
      reportPreparation({
        hasLegalCalendar: true,
        scheduleCount: 1,
        events: [{ reportDueOn: '2026-01-02', reportCount: 1 }],
      }),
    ).toBe(Status.READY_FOR_REVIEW);
    expect(
      reportPreparation({
        hasLegalCalendar: true,
        scheduleCount: 1,
        events: [{ reportDueOn: null, reportCount: 0 }],
      }),
    ).toBe(Status.READY_FOR_REVIEW);
    expect(
      investigationPreparation({
        hasLegalCalendar: false,
        investigationStatuses: [],
      }),
    ).toBe(Status.NOT_STARTED);
    expect(
      investigationPreparation({
        hasLegalCalendar: true,
        investigationStatuses: ['draft'],
      }),
    ).toBe(Status.IN_PROGRESS);
    expect(
      investigationPreparation({
        hasLegalCalendar: true,
        investigationStatuses: ['closed'],
      }),
    ).toBe(Status.READY_FOR_REVIEW);
  });
});
