import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { InvestigationAction } from './entities/investigation-action.entity';
import { InvestigationCause } from './entities/investigation-cause.entity';
import { WorkEventInvestigation } from './entities/work-event-investigation.entity';
import { WorkEvent } from './entities/work-event.entity';
import {
  InvestigationActionInterventionLevel,
  InvestigationCauseLevel,
  InvestigationCauseNature,
  InvestigationStatus,
  WorkEventType,
} from './types/work-event.types';
import { WorkEventInvestigationAnalysisService } from './work-event-investigation-analysis.service';

describe('WorkEventInvestigationAnalysisService', () => {
  const companyId = '60bd6de5-02b6-4927-8379-a5599a271288';
  const actorId = '372f2fa4-0a12-46c2-b39f-e32a89e81e74';
  const eventId = 'afc9b871-63f2-4ee2-a2aa-4b1705aca6c4';
  const immediateKey = 'bc35602c-4f39-47ae-a72f-378087bdbb61';
  const basicKey = '7922cd92-1715-4e97-97b3-105cf9c23718';
  let event: WorkEvent | null;
  let investigation: WorkEventInvestigation;
  let causes: InvestigationCause[];
  let actions: InvestigationAction[];
  let service: WorkEventInvestigationAnalysisService;

  beforeEach(() => {
    event = Object.assign(new WorkEvent(), {
      id: eventId,
      companyId,
      type: WorkEventType.INCIDENT,
    });
    investigation = Object.assign(new WorkEventInvestigation(), {
      id: '1d76f62c-ca7c-42ed-b339-472b3d93ec3b',
      companyId,
      eventId,
      status: InvestigationStatus.DRAFT,
      teamVersion: 0,
      analysisVersion: 0,
      factualNarrative: null,
      analysisMethod: null,
      conclusions: null,
    });
    causes = [];
    actions = [];

    const investigationRepository = {
      findOne: jest.fn(async () => investigation),
      save: jest.fn(async (value) => {
        investigation = value as WorkEventInvestigation;
        return value;
      }),
    };
    const causeRepository = {
      softDelete: jest.fn(async () => ({ affected: causes.length })),
      create: jest.fn((value) =>
        Object.assign(new InvestigationCause(), value),
      ),
      save: jest.fn(async (value) => {
        causes = value as InvestigationCause[];
        return value;
      }),
    };
    const actionRepository = {
      softDelete: jest.fn(async () => ({ affected: actions.length })),
      create: jest.fn((value) =>
        Object.assign(new InvestigationAction(), value),
      ),
      save: jest.fn(async (value) => {
        actions = value as InvestigationAction[];
        return value;
      }),
    };
    const manager = {
      getRepository: jest.fn((entityType) => {
        if (entityType === WorkEventInvestigation)
          return investigationRepository;
        if (entityType === InvestigationCause) return causeRepository;
        if (entityType === InvestigationAction) return actionRepository;
        throw new Error('Unexpected repository');
      }),
    } as unknown as EntityManager;

    service = new WorkEventInvestigationAnalysisService(
      {
        findOne: jest.fn(async () => event),
      } as unknown as Repository<WorkEvent>,
      {
        transaction: jest.fn(async (callback) => callback(manager)),
      } as unknown as DataSource,
    );
  });

  it('saves a versioned analysis and links every action to its causes', async () => {
    const result = await service.saveAnalysis(companyId, actorId, eventId, {
      factualNarrative:
        'La persona transitaba por el corredor durante su jornada.',
      analysisMethod: null,
      conclusions:
        'La condición locativa y el control insuficiente favorecieron el evento.',
      causes: [
        {
          clientKey: immediateKey,
          level: InvestigationCauseLevel.IMMEDIATE,
          nature: InvestigationCauseNature.CONDITION,
          description: 'La superficie estaba húmeda y sin demarcación.',
          evidenceNote: 'Ver registro fotográfico de la inspección.',
        },
        {
          clientKey: basicKey,
          level: InvestigationCauseLevel.BASIC,
          nature: InvestigationCauseNature.CONDITION,
          description: 'No existía una rutina documentada de inspección.',
          evidenceNote: null,
        },
      ],
      actions: [
        {
          description:
            'Implementar y verificar la rutina de inspección locativa.',
          interventionLevel: InvestigationActionInterventionLevel.SOURCE,
          responsibleName: 'Jefatura de operaciones',
          dueOn: '2026-12-20',
          causeKeys: [immediateKey, basicKey],
        },
      ],
    });

    expect(result.analysis_version).toBe(1);
    expect(result.analysis_ready_for_review).toBe(true);
    expect(result.causes).toHaveLength(2);
    expect(result.actions[0].cause_ids).toHaveLength(2);
  });

  it('allows an incomplete draft and lists what remains', async () => {
    const result = await service.saveAnalysis(companyId, actorId, eventId, {
      factualNarrative: null,
      analysisMethod: 'Árbol de causas',
      conclusions: null,
      causes: [],
      actions: [],
    });

    expect(result.analysis_ready_for_review).toBe(false);
    expect(result.analysis_issues).toHaveLength(5);
  });

  it('rejects an action linked to an unknown cause key', async () => {
    await expect(
      service.saveAnalysis(companyId, actorId, eventId, {
        factualNarrative: null,
        analysisMethod: null,
        conclusions: null,
        causes: [],
        actions: [
          {
            description: 'Acción sin causa válida.',
            interventionLevel:
              InvestigationActionInterventionLevel.WORK_ENVIRONMENT,
            responsibleName: 'Responsable SST',
            dueOn: '2026-12-20',
            causeKeys: [immediateKey],
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ValidationException);
  });

  it('does not expose an event from another company', async () => {
    event = null;

    await expect(
      service.saveAnalysis(companyId, actorId, eventId, {
        factualNarrative: null,
        analysisMethod: null,
        conclusions: null,
        causes: [],
        actions: [],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
