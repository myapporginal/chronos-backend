import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkerType } from '@modules/organization-structure/employees/employee-affiliation';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { committeeWriteLock } from '../committee-write-lock';
import {
  ConfigureCoexistenceLeadershipDto,
  CreateCoexistenceAggregateReportDto,
  CreateCoexistenceCommitmentDto,
  CreateCoexistenceMeetingDto,
  CreateCoexistencePeriodDto,
  CreateCoexistenceTrainingDto,
  FollowUpCoexistenceCommitmentDto,
  FormCoexistenceCommitteeDto,
  GenerateCoexistenceCalendarDto,
  OpenCoexistenceCallDto,
  RecordExternalCoexistenceResultsDto,
  RecordCoexistenceAttendanceDto,
  SaveCoexistenceMinuteDto,
  SaveCoexistenceCandidatesDto,
} from './coexistence.dto';
import {
  CoexistenceCommitmentStatus,
  CoexistenceElectionMode,
  CoexistenceMeetingStatus,
  CoexistenceMeetingType,
  CoexistencePeriodStatus,
  CoexistenceRepresentation,
  CoexistenceScopeType,
  CoexistenceSeatType,
  CoexistenceReportCadence,
  evaluateCoexistenceQuorum,
  generateCoexistenceMeetingDates,
  getCoexistenceSeatRequirement,
  getNextCoexistenceStage,
} from './coexistence.types';
import { CoexistenceVotingTokenService } from './coexistence-voting-token.service';
import { CoexistenceBallot } from './entities/coexistence-ballot.entity';
import { CoexistenceCandidate } from './entities/coexistence-candidate.entity';
import { CoexistenceElector } from './entities/coexistence-elector.entity';
import { CoexistenceMember } from './entities/coexistence-member.entity';
import { CoexistenceAggregateReport } from './entities/coexistence-aggregate-report.entity';
import { CoexistenceCommitment } from './entities/coexistence-commitment.entity';
import { CoexistenceMeetingMinute } from './entities/coexistence-meeting-minute.entity';
import { CoexistenceMeeting } from './entities/coexistence-meeting.entity';
import { CoexistencePeriod } from './entities/coexistence-period.entity';
import { CoexistenceTraining } from './entities/coexistence-training.entity';

const COEXISTENCE_PERIOD_WRITE_LOCK = committeeWriteLock('coexistence_periods');
const COEXISTENCE_ELECTOR_WRITE_LOCK = committeeWriteLock(
  'coexistence_electors',
);
const COEXISTENCE_MEETING_WRITE_LOCK = committeeWriteLock(
  'coexistence_meetings',
);

@Injectable()
export class CoexistenceService {
  constructor(
    @InjectRepository(CoexistencePeriod)
    private readonly periodRepository: Repository<CoexistencePeriod>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(WorkCenter)
    private readonly workCenterRepository: Repository<WorkCenter>,
    private readonly dataSource: DataSource,
    private readonly tokenService: CoexistenceVotingTokenService,
  ) {}

  async overview(companyId: string) {
    const [periods, workCenters, currentHeadcount] = await Promise.all([
      this.periodRepository.find({
        where: { companyId },
        relations: {
          electors: true,
          candidates: { ballots: true },
          members: true,
          meetings: { minutes: true, commitments: true },
          trainings: true,
          reports: true,
        },
        order: { createdAt: 'DESC' },
      }),
      this.workCenterRepository.find({
        where: { companyId },
        order: { name: 'ASC' },
      }),
      this.countActiveEmployees(companyId, null),
    ]);
    const requiresCenterCommittees = workCenters.length >= 2;
    return {
      current_headcount: currentHeadcount,
      work_center_count: workCenters.length,
      coverage: {
        requires_center_committees: requiresCenterCommittees,
        central_planned: periods.some(
          (period) => period.scopeType === CoexistenceScopeType.CENTRAL,
        ),
        work_centers: workCenters.map((center) => ({
          id: center.id,
          name: center.name,
          committee_planned: periods.some(
            (period) =>
              period.scopeType === CoexistenceScopeType.WORK_CENTER &&
              period.workCenterId === center.id,
          ),
        })),
      },
      procedure_notice: {
        maximum_calendar_days: 65,
        persists_individual_cases: false,
        sexual_harassment_uses_separate_route: true,
        source: 'Resolución 3461 de 2025, artículo 6',
        effective_from: '2025-09-01',
      },
      periods: await Promise.all(
        periods.map(async (period) =>
          this.periodView(
            period,
            await this.countActiveEmployees(companyId, period.workCenterId),
          ),
        ),
      ),
    };
  }

  async create(
    companyId: string,
    actorId: string,
    dto: CreateCoexistencePeriodDto,
  ) {
    const workCenterId = dto.workCenterId ?? null;
    await this.validateScope(companyId, dto.scopeType, workCenterId);
    const period = this.periodRepository.create({
      id: randomUUID(),
      companyId,
      name: dto.name.trim(),
      scopeType: dto.scopeType,
      workCenterId:
        dto.scopeType === CoexistenceScopeType.WORK_CENTER
          ? workCenterId
          : null,
      electionMode: dto.electionMode,
      status: CoexistencePeriodStatus.DRAFT,
      termStartsOn: dto.termStartsOn,
      termEndsOn: this.termEnd(dto.termStartsOn),
      headcountSnapshot: null,
      principalSeatsPerRepresentation: null,
      substituteSeatsPerRepresentation: null,
      manualCompositionAcknowledgedAt: null,
      manualCompositionAcknowledgedBy: null,
      callOpensAt: null,
      callClosesAt: null,
      votingOpensAt: null,
      votingClosesAt: null,
      scrutinyRecordedAt: null,
      formedAt: null,
      presidentMemberId: null,
      secretaryMemberId: null,
      regulationAdoptedOn: null,
      createdBy: actorId,
    });
    await this.periodRepository.save(period);
    return this.findView(companyId, period.id);
  }

  async openCall(
    companyId: string,
    actorId: string,
    periodId: string,
    dto: OpenCoexistenceCallDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const periods = manager.getRepository(CoexistencePeriod);
      const period = await periods.findOne({
        where: { id: periodId, companyId },
        lock: COEXISTENCE_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CoexistencePeriodStatus.DRAFT);
      this.validateSchedule(period.electionMode, dto);
      const employees = await manager.getRepository(Employee).find({
        where: {
          isActive: true,
          workerType: WorkerType.EMPLOYEE,
          workCenter: {
            companyId,
            ...(period.workCenterId ? { id: period.workCenterId } : {}),
          },
        },
        relations: { workCenter: true },
        order: { lastName: 'ASC', firstName: 'ASC' },
      });
      let requirement;
      try {
        requirement = getCoexistenceSeatRequirement(employees.length);
      } catch (error) {
        throw this.validation('scope_type', (error as Error).message);
      }
      if (requirement.kind === 'manual') {
        if (
          !dto.manualCompositionAcknowledged ||
          dto.manualPrincipalSeats === null ||
          dto.manualPrincipalSeats === undefined ||
          dto.manualSubstituteSeats === null ||
          dto.manualSubstituteSeats === undefined
        ) {
          throw this.validation(
            'manual_composition_acknowledged',
            `La norma no define expresamente la composición para ${employees.length} trabajadores. Registra los puestos validados por una persona competente y confirma la revisión.`,
          );
        }
        period.principalSeatsPerRepresentation = dto.manualPrincipalSeats;
        period.substituteSeatsPerRepresentation = dto.manualSubstituteSeats;
        period.manualCompositionAcknowledgedAt = new Date();
        period.manualCompositionAcknowledgedBy = actorId;
      } else {
        period.principalSeatsPerRepresentation =
          requirement.principalsPerRepresentation;
        period.substituteSeatsPerRepresentation =
          requirement.substitutesPerRepresentation;
      }
      const electors = manager.getRepository(CoexistenceElector);
      await electors.save(
        employees.map((employee) =>
          electors.create({
            id: randomUUID(),
            periodId: period.id,
            employeeId: employee.id,
            fullNameSnapshot:
              `${employee.firstName} ${employee.lastName}`.trim(),
            workCenterIdSnapshot: employee.workCenterId,
            tokenHash: null,
            tokenExpiresAt: null,
            votedAt: null,
          }),
        ),
      );
      period.headcountSnapshot = employees.length;
      period.callOpensAt = new Date(dto.callOpensAt);
      period.callClosesAt = new Date(dto.callClosesAt);
      period.votingOpensAt = dto.votingOpensAt
        ? new Date(dto.votingOpensAt)
        : null;
      period.votingClosesAt = dto.votingClosesAt
        ? new Date(dto.votingClosesAt)
        : null;
      period.status = getNextCoexistenceStage(
        period.status,
        period.electionMode,
      );
      await periods.save(period);
      return this.findViewWithManager(manager, companyId, period.id);
    });
  }

  async saveCandidates(
    companyId: string,
    actorId: string,
    periodId: string,
    dto: SaveCoexistenceCandidatesDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const period = await manager.getRepository(CoexistencePeriod).findOne({
        where: { id: periodId, companyId },
        relations: { electors: true },
        lock: COEXISTENCE_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CoexistencePeriodStatus.CALL_OPEN);
      const uniqueIds = new Set(dto.candidates.map((item) => item.employeeId));
      if (uniqueIds.size !== dto.candidates.length) {
        throw this.validation(
          'candidates',
          'Cada candidatura debe aparecer una sola vez.',
        );
      }
      const eligible = new Map(
        period.electors.map((elector) => [elector.employeeId, elector]),
      );
      if (dto.candidates.some((item) => !eligible.has(item.employeeId))) {
        throw this.validation(
          'candidates',
          'Todas las candidaturas deben pertenecer al censo congelado.',
        );
      }
      this.assertCandidateCount(period, dto.candidates.length, 'candidates');
      const now = new Date();
      const candidates = manager.getRepository(CoexistenceCandidate);
      await candidates.delete({ periodId });
      await candidates.save(
        dto.candidates.map((input) => {
          const elector = eligible.get(input.employeeId)!;
          return candidates.create({
            id: randomUUID(),
            periodId,
            employeeId: input.employeeId,
            fullNameSnapshot: elector.fullNameSnapshot,
            workCenterIdSnapshot: elector.workCenterIdSnapshot,
            eligibilityConfirmedAt: now,
            eligibilityConfirmedBy: actorId,
            externalVoteCount: null,
          });
        }),
      );
      return this.findViewWithManager(manager, companyId, period.id);
    });
  }

  async startVoting(companyId: string, periodId: string) {
    return this.dataSource.transaction(async (manager) => {
      const periods = manager.getRepository(CoexistencePeriod);
      const period = await periods.findOne({
        where: { id: periodId, companyId },
        relations: { electors: true, candidates: true },
        lock: COEXISTENCE_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CoexistencePeriodStatus.CALL_OPEN);
      if (period.electionMode !== CoexistenceElectionMode.MANAGED) {
        throw this.validation(
          'election_mode',
          'La votación interna solo aplica al modo gestionado en Chronos.',
        );
      }
      if (!period.votingClosesAt || period.candidates.length === 0) {
        throw this.validation(
          'candidates',
          'Configura fechas y candidaturas elegibles antes de abrir la votación.',
        );
      }
      const electorRepository = manager.getRepository(CoexistenceElector);
      const voterLinks = period.electors.map((elector) => {
        const generated = this.tokenService.generate();
        elector.tokenHash = generated.tokenHash;
        elector.tokenExpiresAt = period.votingClosesAt;
        return {
          employee_id: elector.employeeId,
          full_name: elector.fullNameSnapshot,
          token: generated.token,
        };
      });
      await electorRepository.save(period.electors);
      period.status = getNextCoexistenceStage(
        period.status,
        period.electionMode,
      );
      await periods.save(period);
      return {
        period: await this.findViewWithManager(manager, companyId, period.id),
        voter_links: voterLinks,
      };
    });
  }

  async previewBallot(token: string) {
    const elector = await this.findElectorByToken(token);
    this.assertTokenUsable(elector);
    return {
      election: {
        name: elector.period.name,
        voting_closes_at: elector.period.votingClosesAt,
      },
      voter: { full_name: elector.fullNameSnapshot },
      max_choices: elector.period.principalSeatsPerRepresentation,
      candidates: elector.period.candidates.map((candidate) => ({
        id: candidate.id,
        full_name: candidate.fullNameSnapshot,
      })),
    };
  }

  async castBallot(token: string, candidateIds: string[]) {
    return this.dataSource.transaction(async (manager) => {
      if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException();
      const electors = manager.getRepository(CoexistenceElector);
      const elector = await electors.findOne({
        where: { tokenHash: this.tokenService.hash(token) },
        relations: { period: { candidates: true } },
        lock: COEXISTENCE_ELECTOR_WRITE_LOCK,
      });
      if (!elector) throw new NotFoundException();
      this.assertTokenUsable(elector);
      const maximum = elector.period.principalSeatsPerRepresentation ?? 0;
      if (candidateIds.length > maximum) {
        throw this.validation(
          'candidate_ids',
          `Puedes seleccionar máximo ${maximum} candidaturas.`,
        );
      }
      const validCandidates = new Set(
        elector.period.candidates.map((candidate) => candidate.id),
      );
      if (candidateIds.some((id) => !validCandidates.has(id))) {
        throw this.validation(
          'candidate_ids',
          'La papeleta contiene una candidatura inválida.',
        );
      }
      const ballotKey = randomUUID();
      const castAt = new Date();
      const ballots = manager.getRepository(CoexistenceBallot);
      await ballots.save(
        candidateIds.map((candidateId) =>
          ballots.create({
            id: randomUUID(),
            periodId: elector.periodId,
            candidateId,
            ballotKey,
          }),
        ),
      );
      elector.votedAt = castAt;
      elector.tokenHash = null;
      elector.tokenExpiresAt = null;
      await electors.save(elector);
      return { receipt: ballotKey, cast_at: castAt };
    });
  }

  async closeVoting(companyId: string, periodId: string) {
    const period = await this.findPeriod(companyId, periodId);
    this.assertStatus(period, CoexistencePeriodStatus.VOTING_OPEN);
    period.status = getNextCoexistenceStage(period.status, period.electionMode);
    period.scrutinyRecordedAt = new Date();
    await this.periodRepository.save(period);
    return this.findView(companyId, period.id);
  }

  async recordExternalResults(
    companyId: string,
    actorId: string,
    periodId: string,
    dto: RecordExternalCoexistenceResultsDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const periods = manager.getRepository(CoexistencePeriod);
      const period = await periods.findOne({
        where: { id: periodId, companyId },
        relations: { electors: true },
        lock: COEXISTENCE_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CoexistencePeriodStatus.CALL_OPEN);
      if (period.electionMode !== CoexistenceElectionMode.EXTERNAL) {
        throw this.validation(
          'election_mode',
          'Este período usa votación gestionada en Chronos.',
        );
      }
      const uniqueIds = new Set(dto.results.map((result) => result.employeeId));
      if (uniqueIds.size !== dto.results.length) {
        throw this.validation(
          'results',
          'Cada candidatura debe aparecer una sola vez.',
        );
      }
      const eligible = new Map(
        period.electors.map((elector) => [elector.employeeId, elector]),
      );
      if (dto.results.some((result) => !eligible.has(result.employeeId))) {
        throw this.validation(
          'results',
          'Todos los resultados deben pertenecer al censo congelado.',
        );
      }
      this.assertCandidateCount(period, dto.results.length, 'results');
      const now = new Date();
      const candidates = manager.getRepository(CoexistenceCandidate);
      await candidates.delete({ periodId });
      await candidates.save(
        dto.results.map((result) => {
          const elector = eligible.get(result.employeeId)!;
          return candidates.create({
            id: randomUUID(),
            periodId,
            employeeId: result.employeeId,
            fullNameSnapshot: elector.fullNameSnapshot,
            workCenterIdSnapshot: elector.workCenterIdSnapshot,
            eligibilityConfirmedAt: now,
            eligibilityConfirmedBy: actorId,
            externalVoteCount: result.voteCount,
          });
        }),
      );
      period.status = getNextCoexistenceStage(
        period.status,
        period.electionMode,
      );
      period.scrutinyRecordedAt = now;
      await periods.save(period);
      return this.findViewWithManager(manager, companyId, period.id);
    });
  }

  async form(
    companyId: string,
    actorId: string,
    periodId: string,
    dto: FormCoexistenceCommitteeDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const periods = manager.getRepository(CoexistencePeriod);
      const period = await periods.findOne({
        where: { id: periodId, companyId },
        relations: { electors: true, candidates: true },
        lock: COEXISTENCE_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CoexistencePeriodStatus.SCRUTINY);
      this.validateComposition(period, dto);
      const eligible = new Map(
        period.electors.map((elector) => [elector.employeeId, elector]),
      );
      const confirmedAt = new Date();
      const members = manager.getRepository(CoexistenceMember);
      await members.save(
        dto.members.map((input) => {
          const elector = eligible.get(input.employeeId)!;
          return members.create({
            id: randomUUID(),
            periodId,
            employeeId: input.employeeId,
            fullNameSnapshot: elector.fullNameSnapshot,
            representation: input.representation,
            seatType: input.seatType,
            seatOrder: input.seatOrder,
            eligibilityConfirmedAt: confirmedAt,
            eligibilityConfirmedBy: actorId,
          });
        }),
      );
      period.status = getNextCoexistenceStage(
        period.status,
        period.electionMode,
      );
      period.formedAt = confirmedAt;
      await periods.save(period);
      return this.findViewWithManager(manager, companyId, period.id);
    });
  }

  async configureLeadership(
    companyId: string,
    periodId: string,
    dto: ConfigureCoexistenceLeadershipDto,
  ) {
    const period = await this.periodRepository.findOne({
      where: { id: periodId, companyId },
      relations: { members: true },
    });
    if (!period) throw new NotFoundException();
    this.assertStatus(period, CoexistencePeriodStatus.FORMED);
    if (dto.presidentMemberId === dto.secretaryMemberId) {
      throw this.validation(
        'secretary_member_id',
        'Presidencia y secretaría deben quedar en integrantes diferentes.',
      );
    }
    const memberIds = new Set(period.members.map((member) => member.id));
    if (
      !memberIds.has(dto.presidentMemberId) ||
      !memberIds.has(dto.secretaryMemberId)
    ) {
      throw this.validation(
        'president_member_id',
        'Presidencia y secretaría deben pertenecer al comité vigente.',
      );
    }
    if (
      dto.regulationAdoptedOn < period.termStartsOn ||
      dto.regulationAdoptedOn > period.termEndsOn ||
      dto.regulationAdoptedOn > new Date().toISOString().slice(0, 10)
    ) {
      throw this.validation(
        'regulation_adopted_on',
        'La adopción del reglamento debe pertenecer al período y no puede quedar en el futuro.',
      );
    }
    period.presidentMemberId = dto.presidentMemberId;
    period.secretaryMemberId = dto.secretaryMemberId;
    period.regulationAdoptedOn = dto.regulationAdoptedOn;
    await this.periodRepository.save(period);
    return this.findView(companyId, periodId);
  }

  async generateMeetingCalendar(
    companyId: string,
    actorId: string,
    periodId: string,
    dto: GenerateCoexistenceCalendarDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const period = await manager.getRepository(CoexistencePeriod).findOne({
        where: { id: periodId, companyId },
        relations: { meetings: true },
        lock: COEXISTENCE_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CoexistencePeriodStatus.FORMED);
      const firstOn = dto.firstMeetingAt.slice(0, 10);
      if (firstOn < period.termStartsOn) {
        throw this.validation(
          'first_meeting_at',
          'La primera reunión debe estar dentro del período del comité.',
        );
      }
      let dates: string[];
      try {
        dates = generateCoexistenceMeetingDates(firstOn, period.termEndsOn);
      } catch (error) {
        throw this.validation('first_meeting_at', (error as Error).message);
      }
      const time = dto.firstMeetingAt.slice(10) || 'T12:00:00.000Z';
      const existing = new Set(
        period.meetings
          .filter((meeting) => meeting.type === CoexistenceMeetingType.ORDINARY)
          .map((meeting) => meeting.scheduledAt.toISOString()),
      );
      const meetings = manager.getRepository(CoexistenceMeeting);
      const missing = dates
        .map((date) => new Date(`${date}${time}`).toISOString())
        .filter((date) => !existing.has(date));
      if (missing.length) {
        await meetings.save(
          missing.map((scheduledAt) =>
            meetings.create({
              id: randomUUID(),
              periodId,
              type: CoexistenceMeetingType.ORDINARY,
              scheduledAt: new Date(scheduledAt),
              location: dto.location.trim(),
              confidentialActivation: false,
              status: CoexistenceMeetingStatus.SCHEDULED,
              attendees: [],
              quorumRequired: null,
              quorumPresent: null,
              quorumMet: null,
              quorumCheckedAt: null,
              heldAt: null,
              createdBy: actorId,
            }),
          ),
        );
      }
      return this.findViewWithManager(manager, companyId, periodId);
    });
  }

  async createMeeting(
    companyId: string,
    actorId: string,
    periodId: string,
    dto: CreateCoexistenceMeetingDto,
  ) {
    const period = await this.findPeriod(companyId, periodId);
    this.assertStatus(period, CoexistencePeriodStatus.FORMED);
    if (dto.type !== CoexistenceMeetingType.EXTRAORDINARY) {
      throw this.validation(
        'type',
        'Las reuniones ordinarias se crean desde el calendario mensual.',
      );
    }
    const scheduledOn = dto.scheduledAt.slice(0, 10);
    if (scheduledOn < period.termStartsOn || scheduledOn > period.termEndsOn) {
      throw this.validation(
        'scheduled_at',
        'La reunión debe estar dentro del período del comité.',
      );
    }
    const meetings = this.dataSource.getRepository(CoexistenceMeeting);
    await meetings.save(
      meetings.create({
        id: randomUUID(),
        periodId,
        type: dto.type,
        scheduledAt: new Date(dto.scheduledAt),
        location: dto.location.trim(),
        confidentialActivation: true,
        status: CoexistenceMeetingStatus.SCHEDULED,
        attendees: [],
        quorumRequired: null,
        quorumPresent: null,
        quorumMet: null,
        quorumCheckedAt: null,
        heldAt: null,
        createdBy: actorId,
      }),
    );
    return this.findView(companyId, periodId);
  }

  async recordMeetingAttendance(
    companyId: string,
    meetingId: string,
    dto: RecordCoexistenceAttendanceDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const meetings = manager.getRepository(CoexistenceMeeting);
      const meeting = await meetings.findOne({
        where: { id: meetingId, period: { companyId } },
        relations: { period: { members: true } },
        lock: COEXISTENCE_MEETING_WRITE_LOCK,
      });
      if (!meeting) throw new NotFoundException();
      if (meeting.status !== CoexistenceMeetingStatus.SCHEDULED) {
        throw this.validation(
          'status',
          'Solo una reunión programada admite cambios de asistencia.',
        );
      }
      const checkedAt = new Date(dto.checkedAt);
      if (checkedAt < meeting.scheduledAt || checkedAt > new Date()) {
        throw this.validation(
          'checked_at',
          'La verificación debe ocurrir desde la hora programada y no puede quedar en el futuro.',
        );
      }
      this.validateMeetingAttendees(meeting.period.members, dto.attendees);
      const principalSeats = meeting.period.members.filter(
        (member) => member.seatType === CoexistenceSeatType.PRINCIPAL,
      ).length;
      const quorum = evaluateCoexistenceQuorum(
        principalSeats,
        dto.attendees.length,
      );
      meeting.attendees = dto.attendees.map((attendee) => ({
        memberId: attendee.memberId,
        replacesMemberId: attendee.replacesMemberId ?? null,
      }));
      meeting.quorumRequired = quorum.required;
      meeting.quorumPresent = quorum.present;
      meeting.quorumMet = quorum.met;
      meeting.quorumCheckedAt = checkedAt;
      await meetings.save(meeting);
      return this.findViewWithManager(manager, companyId, meeting.periodId);
    });
  }

  async saveMeetingMinute(
    companyId: string,
    actorId: string,
    meetingId: string,
    dto: SaveCoexistenceMinuteDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const meetings = manager.getRepository(CoexistenceMeeting);
      const meeting = await meetings.findOne({
        where: { id: meetingId, period: { companyId } },
        relations: { minutes: true },
        lock: COEXISTENCE_MEETING_WRITE_LOCK,
      });
      if (!meeting) throw new NotFoundException();
      if (!meeting.quorumMet || !meeting.quorumCheckedAt) {
        throw this.validation(
          'quorum',
          'Registra un cuórum válido de mitad más uno antes del acta.',
        );
      }
      const minutes = manager.getRepository(CoexistenceMeetingMinute);
      await minutes.save(
        minutes.create({
          id: randomUUID(),
          meetingId,
          version:
            Math.max(0, ...meeting.minutes.map((minute) => minute.version)) + 1,
          categories: dto.categories,
          administrativeDecisions: dto.administrativeDecisions?.trim() || null,
          institutionalRecommendations:
            dto.institutionalRecommendations?.trim() || null,
          privacyAttested: true,
          createdBy: actorId,
        }),
      );
      await meetings.update(meeting.id, {
        status: CoexistenceMeetingStatus.HELD,
        heldAt: meeting.quorumCheckedAt,
      });
      return this.findViewWithManager(manager, companyId, meeting.periodId);
    });
  }

  async createCommitment(
    companyId: string,
    actorId: string,
    meetingId: string,
    dto: CreateCoexistenceCommitmentDto,
  ) {
    const meeting = await this.findMeeting(companyId, meetingId);
    if (meeting.status !== CoexistenceMeetingStatus.HELD) {
      throw this.validation(
        'meeting_id',
        'Guarda el acta antes de registrar compromisos institucionales.',
      );
    }
    if (dto.dueOn < meeting.scheduledAt.toISOString().slice(0, 10)) {
      throw this.validation(
        'due_on',
        'La fecha límite no puede ser anterior a la reunión.',
      );
    }
    const commitments = this.dataSource.getRepository(CoexistenceCommitment);
    await commitments.save(
      commitments.create({
        id: randomUUID(),
        meetingId,
        description: dto.description.trim(),
        responsibleArea: dto.responsibleArea.trim(),
        dueOn: dto.dueOn,
        status: CoexistenceCommitmentStatus.OPEN,
        lastFollowedOn: null,
        followUps: [],
        createdBy: actorId,
      }),
    );
    return this.findView(companyId, meeting.periodId);
  }

  async followUpCommitment(
    companyId: string,
    actorId: string,
    commitmentId: string,
    dto: FollowUpCoexistenceCommitmentDto,
  ) {
    const commitments = this.dataSource.getRepository(CoexistenceCommitment);
    const commitment = await commitments.findOne({
      where: { id: commitmentId, meeting: { period: { companyId } } },
      relations: { meeting: true },
    });
    if (!commitment) throw new NotFoundException();
    if (
      (commitment.lastFollowedOn &&
        dto.followedOn < commitment.lastFollowedOn) ||
      dto.followedOn > new Date().toISOString().slice(0, 10)
    ) {
      throw this.validation(
        'followed_on',
        'El seguimiento debe respetar la secuencia y no puede quedar en el futuro.',
      );
    }
    commitment.status = dto.status;
    commitment.lastFollowedOn = dto.followedOn;
    commitment.followUps = [
      ...commitment.followUps,
      {
        followedOn: dto.followedOn,
        status: dto.status,
        note: dto.note.trim(),
        createdBy: actorId,
        createdAt: new Date().toISOString(),
      },
    ];
    await commitments.save(commitment);
    return this.findView(companyId, commitment.meeting.periodId);
  }

  async createTraining(
    companyId: string,
    actorId: string,
    periodId: string,
    dto: CreateCoexistenceTrainingDto,
  ) {
    const period = await this.periodRepository.findOne({
      where: { id: periodId, companyId },
      relations: { members: true },
    });
    if (!period) throw new NotFoundException();
    this.assertStatus(period, CoexistencePeriodStatus.FORMED);
    const today = new Date().toISOString().slice(0, 10);
    if (
      dto.completedOn < period.termStartsOn ||
      dto.completedOn > period.termEndsOn ||
      dto.completedOn > today
    ) {
      throw this.validation(
        'completed_on',
        'La capacitación debe pertenecer al período y no puede quedar en el futuro.',
      );
    }
    const memberIds = new Set(period.members.map((member) => member.id));
    if (dto.attendeeMemberIds.some((id) => !memberIds.has(id))) {
      throw this.validation(
        'attendee_member_ids',
        'La asistencia solo admite integrantes del período.',
      );
    }
    const trainings = this.dataSource.getRepository(CoexistenceTraining);
    await trainings.save(
      trainings.create({
        id: randomUUID(),
        periodId,
        topic: dto.topic.trim(),
        provider: dto.provider.trim(),
        completedOn: dto.completedOn,
        durationMinutes: dto.durationMinutes,
        attendeeMemberIds: dto.attendeeMemberIds,
        createdBy: actorId,
      }),
    );
    return this.findView(companyId, periodId);
  }

  async createAggregateReport(
    companyId: string,
    actorId: string,
    periodId: string,
    dto: CreateCoexistenceAggregateReportDto,
  ) {
    const period = await this.findPeriod(companyId, periodId);
    this.assertStatus(period, CoexistencePeriodStatus.FORMED);
    if (
      (dto.cadence === CoexistenceReportCadence.QUARTERLY && !dto.quarter) ||
      (dto.cadence === CoexistenceReportCadence.ANNUAL && dto.quarter)
    ) {
      throw this.validation(
        'quarter',
        'El trimestre es obligatorio solo para informes trimestrales.',
      );
    }
    const today = new Date().toISOString().slice(0, 10);
    if (
      dto.periodFrom > dto.periodTo ||
      dto.periodFrom < period.termStartsOn ||
      dto.periodTo > period.termEndsOn ||
      dto.issuedOn < dto.periodTo ||
      dto.issuedOn > today
    ) {
      throw this.validation(
        'period_from',
        'El informe debe cubrir fechas válidas del período y no puede emitirse en el futuro.',
      );
    }
    const reports = this.dataSource.getRepository(CoexistenceAggregateReport);
    await reports.save(
      reports.create({
        id: randomUUID(),
        periodId,
        cadence: dto.cadence,
        year: dto.year,
        quarter: dto.quarter ?? null,
        periodFrom: dto.periodFrom,
        periodTo: dto.periodTo,
        issuedOn: dto.issuedOn,
        ordinaryMeetings: dto.ordinaryMeetings,
        extraordinaryMeetings: dto.extraordinaryMeetings,
        processesReceived: dto.processesReceived,
        processesClosed: dto.processesClosed,
        processesReferred: dto.processesReferred,
        processesOpenAtClose: dto.processesOpenAtClose,
        processesOver65Days: dto.processesOver65Days,
        institutionalRecommendations: dto.institutionalRecommendations.trim(),
        privacyAttested: true,
        createdBy: actorId,
      }),
    );
    return this.findView(companyId, periodId);
  }

  async assertPeriod(companyId: string, periodId: string) {
    return this.findPeriod(companyId, periodId);
  }

  private async findPeriod(companyId: string, periodId: string) {
    const period = await this.periodRepository.findOne({
      where: { id: periodId, companyId },
    });
    if (!period) throw new NotFoundException();
    return period;
  }

  private async findView(companyId: string, periodId: string) {
    return this.findViewWithManager(
      this.dataSource.manager,
      companyId,
      periodId,
    );
  }

  private async findViewWithManager(
    manager: DataSource['manager'],
    companyId: string,
    periodId: string,
  ) {
    const period = await manager.getRepository(CoexistencePeriod).findOne({
      where: { id: periodId, companyId },
      relations: {
        electors: true,
        candidates: { ballots: true },
        members: true,
        meetings: { minutes: true, commitments: true },
        trainings: true,
        reports: true,
      },
    });
    if (!period) throw new NotFoundException();
    return this.periodView(
      period,
      await this.countActiveEmployees(
        companyId,
        period.workCenterId,
        manager.getRepository(Employee),
      ),
    );
  }

  private periodView(period: CoexistencePeriod, currentHeadcount: number) {
    return {
      id: period.id,
      name: period.name,
      scope_type: period.scopeType,
      work_center_id: period.workCenterId,
      election_mode: period.electionMode,
      status: period.status,
      term_starts_on: period.termStartsOn,
      term_ends_on: period.termEndsOn,
      headcount_snapshot: period.headcountSnapshot,
      current_headcount: currentHeadcount,
      headcount_changed:
        period.headcountSnapshot !== null &&
        period.headcountSnapshot !== currentHeadcount,
      principal_seats_per_representation:
        period.principalSeatsPerRepresentation,
      substitute_seats_per_representation:
        period.substituteSeatsPerRepresentation,
      requires_manual_composition_validation:
        period.headcountSnapshot === 5 || period.headcountSnapshot === 20,
      manual_composition_acknowledged: Boolean(
        period.manualCompositionAcknowledgedAt,
      ),
      call_opens_at: period.callOpensAt,
      call_closes_at: period.callClosesAt,
      voting_opens_at: period.votingOpensAt,
      voting_closes_at: period.votingClosesAt,
      scrutiny_recorded_at: period.scrutinyRecordedAt,
      formed_at: period.formedAt,
      president_member_id: period.presidentMemberId,
      secretary_member_id: period.secretaryMemberId,
      regulation_adopted_on: period.regulationAdoptedOn,
      census: {
        eligible: period.electors?.length ?? 0,
        voted:
          period.electors?.filter((elector) => elector.votedAt).length ?? 0,
        people: (period.electors ?? []).map((elector) => ({
          employee_id: elector.employeeId,
          full_name: elector.fullNameSnapshot,
          work_center_id: elector.workCenterIdSnapshot,
          participated: Boolean(elector.votedAt),
        })),
      },
      candidates: (period.candidates ?? [])
        .map((candidate) => ({
          id: candidate.id,
          employee_id: candidate.employeeId,
          full_name: candidate.fullNameSnapshot,
          eligibility_confirmed: true,
          vote_count:
            candidate.externalVoteCount ?? candidate.ballots?.length ?? 0,
        }))
        .sort(
          (a, b) =>
            b.vote_count - a.vote_count ||
            a.full_name.localeCompare(b.full_name),
        ),
      members: (period.members ?? []).map((member) => ({
        id: member.id,
        employee_id: member.employeeId,
        full_name: member.fullNameSnapshot,
        representation: member.representation,
        seat_type: member.seatType,
        seat_order: member.seatOrder,
        eligibility_confirmed: true,
      })),
      meetings: (period.meetings ?? [])
        .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
        .map((meeting) => ({
          id: meeting.id,
          type: meeting.type,
          scheduled_at: meeting.scheduledAt,
          location: meeting.location,
          confidential_activation: meeting.confidentialActivation,
          status: meeting.status,
          attendees: meeting.attendees.map((attendee) => ({
            member_id: attendee.memberId,
            replaces_member_id: attendee.replacesMemberId,
          })),
          quorum_required: meeting.quorumRequired,
          quorum_present: meeting.quorumPresent,
          quorum_met: meeting.quorumMet,
          quorum_checked_at: meeting.quorumCheckedAt,
          held_at: meeting.heldAt,
          minutes: (meeting.minutes ?? [])
            .sort((a, b) => b.version - a.version)
            .map((minute) => ({
              id: minute.id,
              version: minute.version,
              categories: minute.categories,
              administrative_decisions: minute.administrativeDecisions,
              institutional_recommendations:
                minute.institutionalRecommendations,
              privacy_attested: minute.privacyAttested,
              created_at: minute.createdAt,
            })),
          commitments: (meeting.commitments ?? []).map((commitment) => ({
            id: commitment.id,
            description: commitment.description,
            responsible_area: commitment.responsibleArea,
            due_on: commitment.dueOn,
            status: commitment.status,
            last_followed_on: commitment.lastFollowedOn,
            follow_ups: commitment.followUps,
          })),
        })),
      trainings: (period.trainings ?? []).map((training) => ({
        id: training.id,
        topic: training.topic,
        provider: training.provider,
        completed_on: training.completedOn,
        duration_minutes: training.durationMinutes,
        attendee_member_ids: training.attendeeMemberIds,
      })),
      reports: (period.reports ?? []).map((report) => ({
        id: report.id,
        cadence: report.cadence,
        year: report.year,
        quarter: report.quarter,
        period_from: report.periodFrom,
        period_to: report.periodTo,
        issued_on: report.issuedOn,
        ordinary_meetings: report.ordinaryMeetings,
        extraordinary_meetings: report.extraordinaryMeetings,
        processes_received: report.processesReceived,
        processes_closed: report.processesClosed,
        processes_referred: report.processesReferred,
        processes_open_at_close: report.processesOpenAtClose,
        processes_over_65_days: report.processesOver65Days,
        institutional_recommendations: report.institutionalRecommendations,
        privacy_attested: report.privacyAttested,
      })),
    };
  }

  private async validateScope(
    companyId: string,
    scopeType: CoexistenceScopeType,
    workCenterId: string | null,
  ) {
    if (scopeType === CoexistenceScopeType.CENTRAL && workCenterId) {
      throw this.validation(
        'work_center_id',
        'El comité central no admite un centro de trabajo específico.',
      );
    }
    if (scopeType === CoexistenceScopeType.WORK_CENTER && !workCenterId) {
      throw this.validation(
        'work_center_id',
        'Selecciona el centro de trabajo del comité adicional.',
      );
    }
    if (workCenterId) {
      const [center, count] = await Promise.all([
        this.workCenterRepository.findOne({
          where: { id: workCenterId, companyId },
        }),
        this.workCenterRepository.count({ where: { companyId } }),
      ]);
      if (!center) {
        throw this.validation(
          'work_center_id',
          'El centro de trabajo no pertenece a la empresa activa.',
        );
      }
      if (count < 2) {
        throw this.validation(
          'scope_type',
          'El comité adicional por centro aplica cuando la empresa tiene dos o más centros de trabajo.',
        );
      }
    }
  }

  private validateSchedule(
    mode: CoexistenceElectionMode,
    dto: OpenCoexistenceCallDto,
  ) {
    const callOpen = new Date(dto.callOpensAt);
    const callClose = new Date(dto.callClosesAt);
    if (callOpen >= callClose) {
      throw this.validation(
        'call_closes_at',
        'El cierre de convocatoria debe ser posterior a su apertura.',
      );
    }
    if (mode === CoexistenceElectionMode.MANAGED) {
      if (!dto.votingOpensAt || !dto.votingClosesAt) {
        throw this.validation(
          'voting_opens_at',
          'La elección gestionada requiere fechas de votación.',
        );
      }
      const votingOpen = new Date(dto.votingOpensAt);
      const votingClose = new Date(dto.votingClosesAt);
      if (votingOpen < callClose || votingOpen >= votingClose) {
        throw this.validation(
          'voting_opens_at',
          'La votación debe iniciar al cerrar la convocatoria y terminar después.',
        );
      }
    }
  }

  private validateComposition(
    period: CoexistencePeriod,
    dto: FormCoexistenceCommitteeDto,
  ) {
    const ids = new Set(dto.members.map((member) => member.employeeId));
    if (ids.size !== dto.members.length) {
      throw this.validation(
        'members',
        'Una persona no puede ocupar más de un puesto en el mismo período.',
      );
    }
    const eligible = new Set(
      period.electors.map((elector) => elector.employeeId),
    );
    const candidates = new Set(
      period.candidates.map((candidate) => candidate.employeeId),
    );
    if (dto.members.some((member) => !eligible.has(member.employeeId))) {
      throw this.validation(
        'members',
        'Todos los integrantes deben pertenecer al censo congelado.',
      );
    }
    if (
      dto.members.some(
        (member) =>
          member.representation === CoexistenceRepresentation.WORKERS &&
          !candidates.has(member.employeeId),
      )
    ) {
      throw this.validation(
        'members',
        'Los representantes de trabajadores deben provenir de las candidaturas elegibles.',
      );
    }
    for (const representation of Object.values(CoexistenceRepresentation)) {
      for (const seatType of Object.values(CoexistenceSeatType)) {
        const required =
          seatType === CoexistenceSeatType.PRINCIPAL
            ? (period.principalSeatsPerRepresentation ?? 0)
            : (period.substituteSeatsPerRepresentation ?? 0);
        const group = dto.members.filter(
          (member) =>
            member.representation === representation &&
            member.seatType === seatType,
        );
        const orders = new Set(group.map((member) => member.seatOrder));
        if (
          group.length !== required ||
          orders.size !== required ||
          [...orders].some((order) => order < 1 || order > required)
        ) {
          throw this.validation(
            'members',
            `La composición exige ${required} ${seatType} por la representación ${representation}.`,
          );
        }
      }
    }
  }

  private assertCandidateCount(
    period: CoexistencePeriod,
    count: number,
    field: string,
  ) {
    const minimum =
      (period.principalSeatsPerRepresentation ?? 0) +
      (period.substituteSeatsPerRepresentation ?? 0);
    if (count < minimum) {
      throw this.validation(
        field,
        `Registra al menos ${minimum} candidaturas elegibles para cubrir la representación de trabajadores.`,
      );
    }
  }

  private async countActiveEmployees(
    companyId: string,
    workCenterId: string | null,
    repository = this.employeeRepository,
  ) {
    return repository.count({
      where: {
        isActive: true,
        workerType: WorkerType.EMPLOYEE,
        workCenter: {
          companyId,
          ...(workCenterId ? { id: workCenterId } : {}),
        },
      },
    });
  }

  private async findElectorByToken(token: string) {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException();
    const elector = await this.dataSource
      .getRepository(CoexistenceElector)
      .findOne({
        where: { tokenHash: this.tokenService.hash(token) },
        relations: { period: { candidates: true } },
      });
    if (!elector) throw new NotFoundException();
    return elector;
  }

  private async findMeeting(companyId: string, meetingId: string) {
    const meeting = await this.dataSource
      .getRepository(CoexistenceMeeting)
      .findOne({ where: { id: meetingId, period: { companyId } } });
    if (!meeting) throw new NotFoundException();
    return meeting;
  }

  private validateMeetingAttendees(
    members: CoexistenceMember[],
    attendees: RecordCoexistenceAttendanceDto['attendees'],
  ) {
    const membersById = new Map(members.map((member) => [member.id, member]));
    const attendeeIds = new Set(attendees.map((attendee) => attendee.memberId));
    if (attendeeIds.size !== attendees.length) {
      throw this.validation(
        'attendees',
        'Cada integrante puede registrarse una sola vez.',
      );
    }
    const replacedIds = new Set<string>();
    for (const attendee of attendees) {
      const member = membersById.get(attendee.memberId);
      if (!member) {
        throw this.validation(
          'attendees',
          'La asistencia contiene una persona ajena al período.',
        );
      }
      if (member.seatType === CoexistenceSeatType.PRINCIPAL) {
        if (attendee.replacesMemberId) {
          throw this.validation(
            'attendees',
            'Un principal no debe registrar reemplazo.',
          );
        }
        continue;
      }
      const replaced = attendee.replacesMemberId
        ? membersById.get(attendee.replacesMemberId)
        : undefined;
      if (
        !replaced ||
        replaced.seatType !== CoexistenceSeatType.PRINCIPAL ||
        replaced.representation !== member.representation ||
        attendeeIds.has(replaced.id) ||
        replacedIds.has(replaced.id)
      ) {
        throw this.validation(
          'attendees',
          'Cada suplente debe reemplazar a un principal ausente de la misma representación.',
        );
      }
      replacedIds.add(replaced.id);
    }
  }

  private assertTokenUsable(elector: CoexistenceElector) {
    if (
      elector.votedAt ||
      elector.period.status !== CoexistencePeriodStatus.VOTING_OPEN ||
      !elector.tokenExpiresAt ||
      elector.tokenExpiresAt.getTime() < Date.now()
    ) {
      throw this.validation(
        'token',
        'El enlace de votación no está disponible.',
      );
    }
  }

  private termEnd(startsOn: string): string {
    const start = new Date(`${startsOn}T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCFullYear(end.getUTCFullYear() + 2);
    end.setUTCDate(end.getUTCDate() - 1);
    return end.toISOString().slice(0, 10);
  }

  private assertStatus(
    period: CoexistencePeriod,
    expected: CoexistencePeriodStatus,
  ) {
    if (period.status !== expected) {
      throw this.validation(
        'status',
        `La operación requiere el estado ${expected}.`,
      );
    }
  }

  private validation(field: string, message: string) {
    return new ValidationException([{ field, message }]);
  }
}
