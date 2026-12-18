import { StandardPreparationStatus } from '../cycles/types/compliance-cycle.types';
import { ComplianceDashboardService } from './compliance-dashboard.service';

describe('ComplianceDashboardService', () => {
  it('derives the 21 preparation states from their operational modules', async () => {
    const cycle = {
      year: 2026,
      current_applicability: { applicable_article: 9 },
    };
    let projected: ReadonlyMap<string, StandardPreparationStatus> | null = null;
    const cycles = {
      synchronizeCurrent: jest.fn(async () => cycle),
      synchronizePreparation: jest.fn(
        async (
          _companyId: string,
          _userId: string,
          _year: number,
          statuses: ReadonlyMap<string, StandardPreparationStatus>,
        ) => {
          projected = statuses;
          return cycle;
        },
      ),
    };
    const committee = {
      status: 'formed',
      meetings: [{ status: 'held', minutes: [{}] }],
      trainings: [{}],
      reports: [{}],
    };
    const service = new ComplianceDashboardService(
      cycles as never,
      {
        getOverview: jest.fn(async () => ({
          profile: {},
          evaluation: {
            completion_percentage: 100,
            status: 'ready_for_review',
          },
        })),
      } as never,
      {
        overview: jest.fn(async () => ({
          summary: { preparation: 'ready_for_review' },
        })),
      } as never,
      {
        getOverview: jest.fn(async () => ({
          periods: [{ status: 'evidence_registered' }],
        })),
      } as never,
      { overview: jest.fn(async () => ({ periods: [committee] })) } as never,
      { overview: jest.fn(async () => ({ periods: [committee] })) } as never,
      {
        getOverview: jest.fn(async () => ({
          trainings: [{}],
          program_readiness: { status: 'ready_for_review' },
        })),
      } as never,
      {
        overview: jest.fn(async () => ({
          workflow: { preparation: 'ready_for_review' },
        })),
      } as never,
      {
        getOverview: jest.fn(async () => ({
          plan: {},
          acceptance: { status: 'accepted' },
        })),
      } as never,
      {
        overview: jest.fn(async () => ({
          workflow: { preparation: 'ready_for_review' },
        })),
      } as never,
      {
        overview: jest.fn(async () => ({ diagnosis: { status: 'closed' } })),
      } as never,
      {
        overview: jest.fn(async () => ({
          workflow: { activity_count: 1, next_action: 'documented' },
        })),
      } as never,
      {
        getOverview: jest.fn(async () => ({
          summary: {
            active_worker_count: 1,
            evaluated_worker_count: 1,
            overdue_count: 0,
          },
        })),
      } as never,
      {
        getOverview: jest.fn(async () => ({
          summary: { total: 1, pending: 0, overdue: 0 },
        })),
      } as never,
      {
        getOverview: jest.fn(async () => ({
          legal_calendar: {},
          schedules: [{}],
          events: [],
        })),
      } as never,
      {
        overview: jest.fn(async () => ({
          workflow: { asset_count: 1, next_action: 'current' },
        })),
      } as never,
      {
        overview: jest.fn(async () => ({
          workflow: { item_count: 1, next_action: 'current' },
        })),
      } as never,
      {
        overview: jest.fn(async () => ({
          workflow: { version_count: 1, next_action: 'current' },
        })),
      } as never,
      {
        overview: jest.fn(async () => ({
          workflow: { version_count: 1, is_ready_to_review: true },
        })),
      } as never,
      {
        overview: jest.fn(async () => ({
          review: {},
          workflow: { preparation: 'completed' },
        })),
      } as never,
      { count: jest.fn(async () => 1) } as never,
      { count: jest.fn(async () => 1) } as never,
    );

    await service.current('company-id', 'user-id');

    expect(projected).not.toBeNull();
    expect(projected!.size).toBe(21);
    expect([...projected!.values()]).toEqual(
      Array(21).fill(StandardPreparationStatus.READY_FOR_REVIEW),
    );
  });
});
