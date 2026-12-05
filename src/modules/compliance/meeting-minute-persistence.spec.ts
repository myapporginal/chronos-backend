import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { CopasstService } from './copasst/copasst.service';
import {
  CopasstMeetingStatus,
  CopasstQuorumRule,
} from './copasst/copasst.types';
import { CopasstMeetingMinute } from './copasst/entities/copasst-meeting-minute.entity';
import { CopasstMeeting } from './copasst/entities/copasst-meeting.entity';
import { CopasstPeriod } from './copasst/entities/copasst-period.entity';
import { CopasstVotingTokenService } from './copasst/copasst-voting-token.service';
import { CoexistenceService } from './workplace-coexistence/coexistence.service';
import {
  CoexistenceMeetingStatus,
  CoexistenceMinuteCategory,
} from './workplace-coexistence/coexistence.types';
import { CoexistenceMeetingMinute } from './workplace-coexistence/entities/coexistence-meeting-minute.entity';
import { CoexistenceMeeting } from './workplace-coexistence/entities/coexistence-meeting.entity';
import { CoexistencePeriod } from './workplace-coexistence/entities/coexistence-period.entity';
import { CoexistenceVotingTokenService } from './workplace-coexistence/coexistence-voting-token.service';

function transactionDataSource(manager: EntityManager): DataSource {
  return {
    transaction: jest.fn(
      async (
        callback: (transactionManager: EntityManager) => Promise<unknown>,
      ) => callback(manager),
    ),
  } as unknown as DataSource;
}

describe('meeting minute persistence', () => {
  it('updates COPASST meeting scalars without saving its stale minutes relation', async () => {
    const checkedAt = new Date('2026-12-05T15:00:00.000Z');
    const meeting = {
      id: 'meeting-id',
      periodId: 'period-id',
      quorumRule: CopasstQuorumRule.FIRST_CALL,
      quorumCheckedAt: checkedAt,
      minutes: [],
    } as unknown as CopasstMeeting;
    const meetingRepository = {
      findOne: jest.fn().mockResolvedValue(meeting),
      save: jest.fn().mockResolvedValue(meeting),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const minuteRepository = {
      create: jest.fn((input) => input),
      save: jest.fn().mockResolvedValue({}),
    };
    const manager = {
      getRepository: jest.fn((entity) => {
        if (entity === CopasstMeeting) return meetingRepository;
        if (entity === CopasstMeetingMinute) return minuteRepository;
        throw new Error('Unexpected repository');
      }),
    } as unknown as EntityManager;
    const service = new CopasstService(
      {} as Repository<CopasstPeriod>,
      {} as Repository<Employee>,
      {} as Repository<WorkCenter>,
      transactionDataSource(manager),
      {} as CopasstVotingTokenService,
    );
    Object.defineProperty(service, 'findViewWithManager', {
      value: jest.fn().mockResolvedValue({}),
    });

    await service.saveMeetingMinute('company-id', 'actor-id', meeting.id, {
      agenda: 'Agenda',
      discussion: 'Discusión',
      decisions: 'Decisiones',
    });

    expect(meetingRepository.update).toHaveBeenCalledWith(meeting.id, {
      status: CopasstMeetingStatus.HELD,
      heldAt: checkedAt,
    });
    expect(meetingRepository.save).not.toHaveBeenCalled();
  });

  it('updates coexistence meeting scalars without saving its stale minutes relation', async () => {
    const checkedAt = new Date('2026-12-05T15:00:00.000Z');
    const meeting = {
      id: 'meeting-id',
      periodId: 'period-id',
      quorumMet: true,
      quorumCheckedAt: checkedAt,
      minutes: [],
    } as unknown as CoexistenceMeeting;
    const meetingRepository = {
      findOne: jest.fn().mockResolvedValue(meeting),
      save: jest.fn().mockResolvedValue(meeting),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const minuteRepository = {
      create: jest.fn((input) => input),
      save: jest.fn().mockResolvedValue({}),
    };
    const manager = {
      getRepository: jest.fn((entity) => {
        if (entity === CoexistenceMeeting) return meetingRepository;
        if (entity === CoexistenceMeetingMinute) return minuteRepository;
        throw new Error('Unexpected repository');
      }),
    } as unknown as EntityManager;
    const service = new CoexistenceService(
      {} as Repository<CoexistencePeriod>,
      {} as Repository<Employee>,
      {} as Repository<WorkCenter>,
      transactionDataSource(manager),
      {} as CoexistenceVotingTokenService,
    );
    Object.defineProperty(service, 'findViewWithManager', {
      value: jest.fn().mockResolvedValue({}),
    });

    await service.saveMeetingMinute('company-id', 'actor-id', meeting.id, {
      categories: [CoexistenceMinuteCategory.ADMINISTRATION],
      administrativeDecisions: 'Decisión',
      institutionalRecommendations: null,
      privacyAttested: true,
    });

    expect(meetingRepository.update).toHaveBeenCalledWith(meeting.id, {
      status: CoexistenceMeetingStatus.HELD,
      heldAt: checkedAt,
    });
    expect(meetingRepository.save).not.toHaveBeenCalled();
  });
});
