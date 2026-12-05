import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { LegalCalendarVersion } from './entities/legal-calendar-version.entity';
import { OperatingSchedule } from './entities/operating-schedule.entity';
import { WorkEventReport } from './entities/work-event-report.entity';
import { WorkEvent } from './entities/work-event.entity';
import { WorkEventInvestigation } from './entities/work-event-investigation.entity';
import {
  AccidentSeverity,
  HolidayPolicy,
  ReportRecipient,
  WorkEventType,
} from './types/work-event.types';
import { WorkEventsService } from './work-events.service';

describe('WorkEventsService', () => {
  const companyId = '60bd6de5-02b6-4927-8379-a5599a271288';
  const actorId = '372f2fa4-0a12-46c2-b39f-e32a89e81e74';
  const employeeId = 'eb3fe9e0-6a37-4676-9cb1-3cff06e65069';
  const workCenterId = 'a38855cb-ad37-4b8f-ad31-dcdf5506308d';
  let events: WorkEvent[];
  let reports: WorkEventReport[];
  let applicableArticle: number;
  let service: WorkEventsService;

  beforeEach(() => {
    events = [];
    reports = [];
    applicableArticle = 9;
    const calendar = Object.assign(new LegalCalendarVersion(), {
      id: 'edb9e64e-dd89-468d-97a9-0c7f6c50d7ea',
      code: 'CO-L51-1983-v1',
      timezone: 'America/Bogota',
      workingWeekdays: [1, 2, 3, 4, 5],
      holidayPolicy: HolidayPolicy.COLOMBIA_LAW_51_1983,
      sourceTitle: 'Ley 51 de 1983',
      sourceUrl: 'https://www.funcionpublica.gov.co/',
    });
    const eventRepository = {
      create: jest.fn((value) => Object.assign(new WorkEvent(), value)),
      save: jest.fn(async (value) => {
        events.push(value as WorkEvent);
        return value;
      }),
      find: jest.fn(async () => events),
    };
    const reportRepository = {
      create: jest.fn((value) => Object.assign(new WorkEventReport(), value)),
      save: jest.fn(async (value) => {
        reports.push(...(value as WorkEventReport[]));
        return value;
      }),
      findOne: jest.fn(async () => null),
    };
    const scheduleRepository = {
      find: jest.fn(async () => [
        Object.assign(new OperatingSchedule(), {
          id: '90e388cf-aabc-48bf-862d-c580e2f5d374',
          companyId,
          workCenterId: null,
          timezone: 'America/Bogota',
          workingWeekdays: [1, 2, 3, 4, 5],
          startsAt: '08:00',
          endsAt: '17:00',
        }),
      ]),
    };
    const investigationRepository = {
      create: jest.fn((value) =>
        Object.assign(new WorkEventInvestigation(), value),
      ),
      save: jest.fn(async (value) => value),
    };
    const manager = {
      getRepository: jest.fn((entity) => {
        if (entity === WorkEvent) return eventRepository;
        if (entity === WorkEventReport) return reportRepository;
        if (entity === WorkEventInvestigation) return investigationRepository;
        throw new Error('Unexpected repository');
      }),
    } as unknown as EntityManager;

    service = new WorkEventsService(
      eventRepository as unknown as Repository<WorkEvent>,
      reportRepository as unknown as Repository<WorkEventReport>,
      scheduleRepository as unknown as Repository<OperatingSchedule>,
      {
        findOne: jest.fn(async () => calendar),
      } as unknown as Repository<LegalCalendarVersion>,
      {
        findOne: jest.fn(async () => ({
          id: employeeId,
          workCenterId,
          workCenter: { companyId },
        })),
      } as never,
      {
        findOne: jest.fn(async () => ({ id: workCenterId, companyId })),
      } as never,
      { findOne: jest.fn() } as never,
      { findOne: jest.fn() } as never,
      {
        resolveApplicableArticle: jest.fn(async () => applicableArticle),
      } as never,
      {} as never,
      {
        transaction: jest.fn(async (callback) => callback(manager)),
      } as unknown as DataSource,
    );
  });

  it('creates the event, legal deadlines and required report destinations atomically', async () => {
    const result = await service.createEvent(companyId, actorId, {
      type: WorkEventType.WORK_ACCIDENT,
      employeeId,
      workCenterId,
      workAreaId: null,
      hazardId: null,
      occurredOn: '2026-12-04',
      occurredTime: '09:30',
      diagnosisReceivedOn: null,
      diagnosisIssuer: null,
      diagnosisReference: null,
      accidentSeverity: AccidentSeverity.SERIOUS,
      factualSummary: 'Caída al mismo nivel durante el desplazamiento interno.',
      mechanism: 'Superficie de tránsito húmeda.',
    });

    expect(result.report_due_on).toBe('2026-12-09');
    expect(result.investigation_due_on).toBe('2026-12-19');
    expect(result.operating_schedule).toEqual(
      expect.objectContaining({ inherited: true, starts_at: '08:00' }),
    );
    expect(reports.map((report) => report.recipient)).toEqual([
      ReportRecipient.ARL,
      ReportRecipient.EPS,
      ReportRecipient.TERRITORIAL_OFFICE,
    ]);
  });

  it('rejects event creation outside Article 9 applicability', async () => {
    applicableArticle = 3;

    await expect(
      service.createEvent(companyId, actorId, {
        type: WorkEventType.INCIDENT,
        employeeId,
        workCenterId,
        workAreaId: null,
        hazardId: null,
        occurredOn: '2026-12-04',
        occurredTime: null,
        diagnosisReceivedOn: null,
        diagnosisIssuer: null,
        diagnosisReference: null,
        accidentSeverity: null,
        factualSummary:
          'Objeto inestable detectado antes de causar una lesión.',
        mechanism: null,
      }),
    ).rejects.toBeInstanceOf(ValidationException);
  });

  it('does not update a report that is outside the authenticated company', async () => {
    await expect(
      service.submitReport(companyId, actorId, 'foreign-report', {
        submittedOn: '2026-12-05',
        filingNumber: 'RAD-001',
        channel: 'Portal web',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
