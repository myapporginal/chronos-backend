import { NotFoundException } from '@common/exceptions/not-found.exception';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkEventInvestigation } from './entities/work-event-investigation.entity';
import { InvestigationTeamParticipant } from './entities/investigation-team-participant.entity';
import { WorkEvent } from './entities/work-event.entity';
import {
  AccidentSeverity,
  InvestigationParticipantRole,
  InvestigationParticipantSource,
  WorkEventType,
} from './types/work-event.types';
import { WorkEventInvestigationsService } from './work-event-investigations.service';

describe('WorkEventInvestigationsService', () => {
  const companyId = '60bd6de5-02b6-4927-8379-a5599a271288';
  const actorId = '372f2fa4-0a12-46c2-b39f-e32a89e81e74';
  const eventId = 'afc9b871-63f2-4ee2-a2aa-4b1705aca6c4';
  const employeeId = 'eb3fe9e0-6a37-4676-9cb1-3cff06e65069';
  let event: WorkEvent | null;
  let investigation: WorkEventInvestigation | null;
  let participants: InvestigationTeamParticipant[];
  let service: WorkEventInvestigationsService;

  beforeEach(() => {
    event = Object.assign(new WorkEvent(), {
      id: eventId,
      companyId,
      type: WorkEventType.INCIDENT,
      accidentSeverity: null,
    });
    investigation = null;
    participants = [];

    const investigationRepository = {
      findOne: jest.fn(async () => investigation),
      create: jest.fn((value) =>
        Object.assign(new WorkEventInvestigation(), value),
      ),
      save: jest.fn(async (value) => {
        investigation = value as WorkEventInvestigation;
        return value;
      }),
    };
    const participantRepository = {
      softDelete: jest.fn(async () => ({ affected: participants.length })),
      create: jest.fn((value) =>
        Object.assign(new InvestigationTeamParticipant(), value),
      ),
      save: jest.fn(async (value) => {
        participants = value as InvestigationTeamParticipant[];
        return value;
      }),
    };
    const manager = {
      getRepository: jest.fn((entityType) => {
        if (entityType === WorkEventInvestigation)
          return investigationRepository;
        if (entityType === InvestigationTeamParticipant)
          return participantRepository;
        throw new Error('Unexpected repository');
      }),
    } as unknown as EntityManager;

    service = new WorkEventInvestigationsService(
      {
        findOne: jest.fn(async () => event),
      } as unknown as Repository<WorkEvent>,
      investigationRepository as unknown as Repository<WorkEventInvestigation>,
      {
        find: jest.fn(async () => [
          Object.assign(new Employee(), {
            id: employeeId,
            firstName: 'Ana',
            lastName: 'Pérez',
            workCenter: { companyId },
          }),
        ]),
      } as unknown as Repository<Employee>,
      {
        transaction: jest.fn(async (callback) => callback(manager)),
      } as unknown as DataSource,
    );
  });

  it('saves an incomplete draft team and explains what is still required', async () => {
    const result = await service.saveTeam(companyId, actorId, eventId, {
      participants: [
        {
          role: InvestigationParticipantRole.AREA_RESPONSIBLE,
          source: InvestigationParticipantSource.INTERNAL,
          employeeId,
          fullName: null,
          roleTitle: 'Jefatura de operaciones',
          organization: null,
          licenseNumber: null,
          licenseIssuedBy: null,
        },
      ],
    });

    expect(result.status).toBe('draft');
    expect(result.team_ready_for_closure).toBe(false);
    expect(result.team_issues).toHaveLength(2);
    expect(result.participants[0]).toEqual(
      expect.objectContaining({ full_name: 'Ana Pérez', team_version: 1 }),
    );
  });

  it('requires and accepts a licensed professional for a serious accident', async () => {
    event!.type = WorkEventType.WORK_ACCIDENT;
    event!.accidentSeverity = AccidentSeverity.SERIOUS;
    const roles = [
      InvestigationParticipantRole.AREA_RESPONSIBLE,
      InvestigationParticipantRole.COPASST_OR_VIGIA,
      InvestigationParticipantRole.SST_RESPONSIBLE,
      InvestigationParticipantRole.LICENSED_SST_PROFESSIONAL,
    ];

    const result = await service.saveTeam(companyId, actorId, eventId, {
      participants: roles.map((role) => ({
        role,
        source: InvestigationParticipantSource.EXTERNAL,
        employeeId: null,
        fullName: `Participante ${role}`,
        roleTitle: 'Rol de investigación',
        organization: 'Asesoría SST',
        licenseNumber:
          role === InvestigationParticipantRole.LICENSED_SST_PROFESSIONAL
            ? 'SST-12345'
            : null,
        licenseIssuedBy: null,
      })),
    });

    expect(result.team_ready_for_closure).toBe(true);
    expect(result.team_issues).toEqual([]);
  });

  it('does not expose an event from another company', async () => {
    event = null;

    await expect(
      service.saveTeam(companyId, actorId, eventId, { participants: [] }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
