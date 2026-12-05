import { DataSource, EntityManager, Repository } from 'typeorm';
import { User } from '@modules/access-control/users/user.entity';
import { LegalRepresentative } from '@modules/compliance/legal-representative/entities/legal-representative.entity';
import { InvestigationAcceptance } from './entities/investigation-acceptance.entity';
import { InvestigationAction } from './entities/investigation-action.entity';
import { InvestigationCause } from './entities/investigation-cause.entity';
import { InvestigationReview } from './entities/investigation-review.entity';
import { InvestigationTeamParticipant } from './entities/investigation-team-participant.entity';
import { InvestigationTransition } from './entities/investigation-transition.entity';
import { WorkEventInvestigation } from './entities/work-event-investigation.entity';
import { WorkEvent } from './entities/work-event.entity';
import { InvestigationAcceptanceTokenService } from './services/investigation-acceptance-token.service';
import { InvestigationSnapshotService } from './services/investigation-snapshot.service';
import {
  InvestigationActionInterventionLevel,
  InvestigationActionStatus,
  InvestigationCauseLevel,
  InvestigationCauseNature,
  InvestigationParticipantRole,
  InvestigationParticipantSource,
  InvestigationStatus,
  WorkEventType,
} from './types/work-event.types';
import { WorkEventInvestigationWorkflowService } from './work-event-investigation-workflow.service';

describe('WorkEventInvestigationWorkflowService', () => {
  it('freezes a complete draft and creates one acceptance per investigator', async () => {
    const companyId = '60bd6de5-02b6-4927-8379-a5599a271288';
    const actorId = '372f2fa4-0a12-46c2-b39f-e32a89e81e74';
    const eventId = 'afc9b871-63f2-4ee2-a2aa-4b1705aca6c4';
    const investigation = Object.assign(new WorkEventInvestigation(), {
      id: '1d76f62c-ca7c-42ed-b339-472b3d93ec3b',
      companyId,
      eventId,
      status: InvestigationStatus.DRAFT,
      revision: 1,
      teamVersion: 2,
      analysisVersion: 3,
      factualNarrative:
        'La persona transitaba por el corredor durante su jornada.',
      analysisMethod: null,
      conclusions: 'La condición locativa favoreció el evento.',
    });
    const event = Object.assign(new WorkEvent(), {
      id: eventId,
      companyId,
      type: WorkEventType.INCIDENT,
      accidentSeverity: null,
      employeeId: 'dfd9d59b-4f54-49cf-b3fc-41f45aaf9a18',
      workCenterId: 'df776bdc-a8c6-405d-a05b-1b6594f5033f',
      workAreaId: null,
      hazardId: null,
      occurredOn: '2026-12-05',
      occurredTime: '08:00:00',
      diagnosisReceivedOn: null,
      factualSummary: 'Caída al mismo nivel.',
      mechanism: null,
      investigationDueOn: '2026-12-20',
    });
    const roles = [
      InvestigationParticipantRole.AREA_RESPONSIBLE,
      InvestigationParticipantRole.COPASST_OR_VIGIA,
      InvestigationParticipantRole.SST_RESPONSIBLE,
    ];
    const participants = roles.map((role, index) =>
      Object.assign(new InvestigationTeamParticipant(), {
        id: `00000000-0000-4000-8000-00000000000${index}`,
        investigationId: investigation.id,
        teamVersion: 2,
        role,
        source: InvestigationParticipantSource.EXTERNAL,
        employeeId: null,
        fullName: `Persona ${index + 1}`,
        roleTitle: 'Equipo investigador',
        organization: null,
        licenseNumber: null,
        licenseIssuedBy: null,
      }),
    );
    const immediate = Object.assign(new InvestigationCause(), {
      id: '97079a38-8c6d-4b11-a443-fd5eedbccd91',
      investigationId: investigation.id,
      level: InvestigationCauseLevel.IMMEDIATE,
      nature: InvestigationCauseNature.CONDITION,
      description: 'Piso húmedo.',
      evidenceNote: null,
    });
    const basic = Object.assign(new InvestigationCause(), {
      id: '786907a3-f167-4df9-b121-62e305c3622f',
      investigationId: investigation.id,
      level: InvestigationCauseLevel.BASIC,
      nature: InvestigationCauseNature.CONDITION,
      description: 'Inspección insuficiente.',
      evidenceNote: null,
    });
    const action = Object.assign(new InvestigationAction(), {
      id: '7216d2bf-fabe-4ec3-837b-7b57dad5f333',
      investigationId: investigation.id,
      description: 'Implementar inspección diaria.',
      interventionLevel: InvestigationActionInterventionLevel.SOURCE,
      responsibleName: 'Operaciones',
      dueOn: '2026-12-20',
      status: InvestigationActionStatus.PENDING,
      causes: [immediate, basic],
    });
    const savedAcceptances: InvestigationAcceptance[] = [];
    let savedReview: InvestigationReview | null = null;

    const repositories = new Map<unknown, Record<string, jest.Mock>>([
      [WorkEvent, { findOne: jest.fn(async () => event) }],
      [
        WorkEventInvestigation,
        {
          findOne: jest.fn(async () => investigation),
          save: jest.fn(async (value) => value),
        },
      ],
      [
        InvestigationTeamParticipant,
        { find: jest.fn(async () => participants) },
      ],
      [InvestigationCause, { find: jest.fn(async () => [immediate, basic]) }],
      [InvestigationAction, { find: jest.fn(async () => [action]) }],
      [
        InvestigationReview,
        {
          findOne: jest.fn(async () => null),
          create: jest.fn((value) =>
            Object.assign(new InvestigationReview(), value),
          ),
          save: jest.fn(async (value) => {
            savedReview = value as InvestigationReview;
            return value;
          }),
        },
      ],
      [
        InvestigationAcceptance,
        {
          create: jest.fn((value) =>
            Object.assign(new InvestigationAcceptance(), value),
          ),
          save: jest.fn(async (value) => {
            savedAcceptances.push(...(value as InvestigationAcceptance[]));
            return value;
          }),
        },
      ],
      [
        InvestigationTransition,
        {
          create: jest.fn((value) =>
            Object.assign(new InvestigationTransition(), value),
          ),
          save: jest.fn(async (value) => value),
        },
      ],
    ]);
    const manager = {
      getRepository: jest.fn((entity) => repositories.get(entity)),
    } as unknown as EntityManager;
    const service = new WorkEventInvestigationWorkflowService(
      {} as Repository<InvestigationAcceptance>,
      {} as Repository<LegalRepresentative>,
      {} as Repository<User>,
      {
        transaction: jest.fn(async (callback) => callback(manager)),
      } as unknown as DataSource,
      new InvestigationSnapshotService(),
      new InvestigationAcceptanceTokenService(),
    );

    const result = await service.submit(companyId, actorId, eventId);

    expect(result.status).toBe('pending');
    expect(investigation.status).toBe(InvestigationStatus.IN_REVIEW);
    expect(savedReview?.snapshotHash).toHaveLength(64);
    expect(savedAcceptances).toHaveLength(3);
  });
});
