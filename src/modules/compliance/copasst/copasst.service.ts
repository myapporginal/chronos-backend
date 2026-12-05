import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkerType } from '@modules/organization-structure/employees/employee-affiliation';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { InvestigationTeamParticipant } from '@modules/compliance/incidents/entities/investigation-team-participant.entity';
import { InvestigationParticipantRole } from '@modules/compliance/incidents/types/work-event.types';
import { InjectRepository } from '@nestjs/typeorm';
import { Injectable } from '@nestjs/common';
import { DataSource, In, Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { committeeWriteLock } from '../committee-write-lock';
import {
  CreateCopasstCommitmentDto,
  CreateCopasstMeetingDto,
  CreateCopasstPeriodDto,
  CreateCopasstReportDto,
  CreateCopasstTrainingDto,
  FollowUpCopasstCommitmentDto,
  FormCopasstDto,
  GenerateCopasstCalendarDto,
  OpenCopasstCallDto,
  RecordCopasstAttendanceDto,
  RecordExternalCopasstResultsDto,
  SaveCopasstMinuteDto,
  SaveCopasstCandidatesDto,
} from './copasst.dto';
import {
  CopasstCommitmentStatus,
  CopasstElectionMode,
  CopasstMeetingStatus,
  CopasstMeetingType,
  CopasstPeriodStatus,
  CopasstRepresentation,
  CopasstScopeType,
  CopasstSeatType,
  evaluateCopasstQuorum,
  generateMonthlyMeetingDates,
  getCopasstSeatRequirement,
  getNextCopasstStage,
} from './copasst.types';
import { CopasstBallot } from './entities/copasst-ballot.entity';
import { CopasstCandidate } from './entities/copasst-candidate.entity';
import { CopasstElector } from './entities/copasst-elector.entity';
import { CopasstMember } from './entities/copasst-member.entity';
import { CopasstCommitment } from './entities/copasst-commitment.entity';
import { CopasstMeetingMinute } from './entities/copasst-meeting-minute.entity';
import { CopasstMeeting } from './entities/copasst-meeting.entity';
import { CopasstPeriod } from './entities/copasst-period.entity';
import { CopasstReport } from './entities/copasst-report.entity';
import { CopasstTraining } from './entities/copasst-training.entity';
import { CopasstVotingTokenService } from './copasst-voting-token.service';

const COPASST_PERIOD_WRITE_LOCK = committeeWriteLock('copasst_periods');
const COPASST_ELECTOR_WRITE_LOCK = committeeWriteLock('copasst_electors');
const COPASST_MEETING_WRITE_LOCK = committeeWriteLock('copasst_meetings');

@Injectable()
export class CopasstService {
  constructor(
    @InjectRepository(CopasstPeriod)
    private readonly periodRepository: Repository<CopasstPeriod>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(WorkCenter)
    private readonly workCenterRepository: Repository<WorkCenter>,
    private readonly dataSource: DataSource,
    private readonly tokenService: CopasstVotingTokenService,
  ) {}

  async overview(companyId: string) {
    const periods = await this.periodRepository.find({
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
    });
    const currentHeadcount = await this.countActiveEmployees(companyId, []);
    const investigationParticipations =
      await this.findInvestigationParticipations(companyId);
    return {
      current_headcount: currentHeadcount,
      periods: periods.map((period) =>
        this.periodView(period, currentHeadcount, investigationParticipations),
      ),
    };
  }

  async create(
    companyId: string,
    actorId: string,
    dto: CreateCopasstPeriodDto,
  ) {
    const scopeIds = dto.workCenterIds ?? [];
    await this.validateScope(companyId, dto.scopeType, scopeIds);
    const termEndsOn = this.termEnd(dto.termStartsOn);
    const period = this.periodRepository.create({
      id: randomUUID(),
      companyId,
      name: dto.name.trim(),
      scopeType: dto.scopeType,
      scopeWorkCenterIds:
        dto.scopeType === CopasstScopeType.COMPANY ? [] : scopeIds,
      electionMode: dto.electionMode,
      status: CopasstPeriodStatus.DRAFT,
      termStartsOn: dto.termStartsOn,
      termEndsOn,
      headcountSnapshot: null,
      seatsPerRepresentation: null,
      callOpensAt: null,
      callClosesAt: null,
      votingOpensAt: null,
      votingClosesAt: null,
      scrutinyRecordedAt: null,
      formedAt: null,
      createdBy: actorId,
    });
    await this.periodRepository.save(period);
    return this.findView(companyId, period.id);
  }

  async openCall(companyId: string, periodId: string, dto: OpenCopasstCallDto) {
    return this.dataSource.transaction(async (manager) => {
      const periods = manager.getRepository(CopasstPeriod);
      const period = await periods.findOne({
        where: { id: periodId, companyId },
        lock: COPASST_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CopasstPeriodStatus.DRAFT);
      this.validateSchedule(period.electionMode, dto);
      const employees = await manager.getRepository(Employee).find({
        where: {
          isActive: true,
          workerType: WorkerType.EMPLOYEE,
          workCenter: {
            companyId,
            ...(period.scopeWorkCenterIds.length
              ? { id: In(period.scopeWorkCenterIds) }
              : {}),
          },
        },
        relations: { workCenter: true },
        order: { lastName: 'ASC', firstName: 'ASC' },
      });
      let requirement;
      try {
        requirement = getCopasstSeatRequirement(employees.length);
      } catch (error) {
        throw new ValidationException([
          { field: 'scope_type', message: (error as Error).message },
        ]);
      }
      const electors = manager.getRepository(CopasstElector);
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
      period.seatsPerRepresentation = requirement.principalsPerRepresentation;
      period.callOpensAt = new Date(dto.callOpensAt);
      period.callClosesAt = new Date(dto.callClosesAt);
      period.votingOpensAt = dto.votingOpensAt
        ? new Date(dto.votingOpensAt)
        : null;
      period.votingClosesAt = dto.votingClosesAt
        ? new Date(dto.votingClosesAt)
        : null;
      period.status = getNextCopasstStage(period.status, period.electionMode);
      await periods.save(period);
      return this.findViewWithManager(manager, companyId, period.id);
    });
  }

  async saveCandidates(
    companyId: string,
    periodId: string,
    dto: SaveCopasstCandidatesDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const period = await manager.getRepository(CopasstPeriod).findOne({
        where: { id: periodId, companyId },
        relations: { electors: true },
        lock: COPASST_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CopasstPeriodStatus.CALL_OPEN);
      const eligible = new Map(
        period.electors.map((elector) => [elector.employeeId, elector]),
      );
      const missing = dto.employeeIds.find((id) => !eligible.has(id));
      if (missing) {
        throw new ValidationException([
          {
            field: 'employee_ids',
            message:
              'Todos los candidatos deben pertenecer al censo congelado.',
          },
        ]);
      }
      const minimum = (period.seatsPerRepresentation ?? 0) * 2;
      if (dto.employeeIds.length < minimum) {
        throw new ValidationException([
          {
            field: 'employee_ids',
            message: `Registra al menos ${minimum} candidatos para cubrir principales y suplentes.`,
          },
        ]);
      }
      const candidates = manager.getRepository(CopasstCandidate);
      await candidates.delete({ periodId });
      await candidates.save(
        dto.employeeIds.map((employeeId) => {
          const elector = eligible.get(employeeId)!;
          return candidates.create({
            id: randomUUID(),
            periodId,
            employeeId,
            fullNameSnapshot: elector.fullNameSnapshot,
            workCenterIdSnapshot: elector.workCenterIdSnapshot,
            externalVoteCount: null,
          });
        }),
      );
      return this.findViewWithManager(manager, companyId, period.id);
    });
  }

  async startVoting(companyId: string, periodId: string) {
    return this.dataSource.transaction(async (manager) => {
      const periods = manager.getRepository(CopasstPeriod);
      const period = await periods.findOne({
        where: { id: periodId, companyId },
        relations: { electors: true, candidates: true },
        lock: COPASST_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CopasstPeriodStatus.CALL_OPEN);
      if (period.electionMode !== CopasstElectionMode.MANAGED) {
        throw this.validation(
          'election_mode',
          'La votación interna solo aplica al modo gestionado en Chronos.',
        );
      }
      if (!period.votingClosesAt || period.candidates.length === 0) {
        throw this.validation(
          'candidate_ids',
          'Configura fechas y candidaturas antes de abrir la votación.',
        );
      }
      const electorRepo = manager.getRepository(CopasstElector);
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
      await electorRepo.save(period.electors);
      period.status = getNextCopasstStage(period.status, period.electionMode);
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
    const period = elector.period;
    return {
      election: { name: period.name, voting_closes_at: period.votingClosesAt },
      voter: { full_name: elector.fullNameSnapshot },
      max_choices: period.seatsPerRepresentation,
      candidates: period.candidates.map((candidate) => ({
        id: candidate.id,
        full_name: candidate.fullNameSnapshot,
      })),
    };
  }

  async castBallot(token: string, candidateIds: string[]) {
    return this.dataSource.transaction(async (manager) => {
      if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException();
      const electors = manager.getRepository(CopasstElector);
      const elector = await electors.findOne({
        where: { tokenHash: this.tokenService.hash(token) },
        relations: { period: { candidates: true } },
        lock: COPASST_ELECTOR_WRITE_LOCK,
      });
      if (!elector) throw new NotFoundException();
      this.assertTokenUsable(elector);
      const maximum = elector.period.seatsPerRepresentation ?? 0;
      if (candidateIds.length > maximum) {
        throw this.validation(
          'candidate_ids',
          `Puedes seleccionar máximo ${maximum} candidatos.`,
        );
      }
      const candidates = new Set(
        elector.period.candidates.map((candidate) => candidate.id),
      );
      if (candidateIds.some((id) => !candidates.has(id))) {
        throw this.validation(
          'candidate_ids',
          'La papeleta contiene una candidatura inválida.',
        );
      }
      const ballotKey = randomUUID();
      const castAt = new Date();
      const ballots = manager.getRepository(CopasstBallot);
      await ballots.save(
        candidateIds.map((candidateId) =>
          ballots.create({
            id: randomUUID(),
            periodId: elector.periodId,
            candidateId,
            ballotKey,
            castAt,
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
    this.assertStatus(period, CopasstPeriodStatus.VOTING_OPEN);
    period.status = getNextCopasstStage(period.status, period.electionMode);
    period.scrutinyRecordedAt = new Date();
    await this.periodRepository.save(period);
    return this.findView(companyId, period.id);
  }

  async recordExternalResults(
    companyId: string,
    periodId: string,
    dto: RecordExternalCopasstResultsDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const periods = manager.getRepository(CopasstPeriod);
      const period = await periods.findOne({
        where: { id: periodId, companyId },
        relations: { electors: true },
        lock: COPASST_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CopasstPeriodStatus.CALL_OPEN);
      if (period.electionMode !== CopasstElectionMode.EXTERNAL) {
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
      const minimum = (period.seatsPerRepresentation ?? 0) * 2;
      if (dto.results.length < minimum) {
        throw this.validation(
          'results',
          `Registra al menos ${minimum} candidaturas con resultado.`,
        );
      }
      const candidates = manager.getRepository(CopasstCandidate);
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
            externalVoteCount: result.voteCount,
          });
        }),
      );
      period.status = getNextCopasstStage(period.status, period.electionMode);
      period.scrutinyRecordedAt = new Date();
      await periods.save(period);
      return this.findViewWithManager(manager, companyId, period.id);
    });
  }

  async form(companyId: string, periodId: string, dto: FormCopasstDto) {
    return this.dataSource.transaction(async (manager) => {
      const periods = manager.getRepository(CopasstPeriod);
      const period = await periods.findOne({
        where: { id: periodId, companyId },
        relations: { electors: true, candidates: true },
        lock: COPASST_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CopasstPeriodStatus.SCRUTINY);
      this.validateComposition(period, dto);
      const eligible = new Map(
        period.electors.map((elector) => [elector.employeeId, elector]),
      );
      const members = manager.getRepository(CopasstMember);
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
          });
        }),
      );
      period.status = getNextCopasstStage(period.status, period.electionMode);
      period.formedAt = new Date();
      await periods.save(period);
      return this.findViewWithManager(manager, companyId, period.id);
    });
  }

  async generateMeetingCalendar(
    companyId: string,
    actorId: string,
    periodId: string,
    dto: GenerateCopasstCalendarDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const period = await manager.getRepository(CopasstPeriod).findOne({
        where: { id: periodId, companyId },
        relations: { meetings: true },
        lock: COPASST_PERIOD_WRITE_LOCK,
      });
      if (!period) throw new NotFoundException();
      this.assertStatus(period, CopasstPeriodStatus.FORMED);
      if (dto.firstMeetingAt.slice(0, 10) < period.termStartsOn) {
        throw this.validation(
          'first_meeting_at',
          'La primera reunión debe estar dentro del período COPASST.',
        );
      }
      let dates: string[];
      try {
        dates = generateMonthlyMeetingDates(
          dto.firstMeetingAt,
          period.termEndsOn,
        );
      } catch (error) {
        throw this.validation('first_meeting_at', (error as Error).message);
      }
      const existing = new Set(
        period.meetings
          .filter((meeting) => meeting.type === CopasstMeetingType.ORDINARY)
          .map((meeting) => meeting.scheduledAt.toISOString()),
      );
      const meetings = manager.getRepository(CopasstMeeting);
      const missing = dates.filter((date) => !existing.has(date));
      if (missing.length > 0) {
        await meetings.save(
          missing.map((scheduledAt) =>
            meetings.create({
              id: randomUUID(),
              periodId,
              type: CopasstMeetingType.ORDINARY,
              scheduledAt: new Date(scheduledAt),
              location: dto.location.trim(),
              reason: null,
              status: CopasstMeetingStatus.SCHEDULED,
              attendees: [],
              quorumRule: null,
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
    dto: CreateCopasstMeetingDto,
  ) {
    const period = await this.findPeriod(companyId, periodId);
    this.assertStatus(period, CopasstPeriodStatus.FORMED);
    const scheduledOn = dto.scheduledAt.slice(0, 10);
    if (scheduledOn < period.termStartsOn || scheduledOn > period.termEndsOn) {
      throw this.validation(
        'scheduled_at',
        'La reunión debe estar dentro del período COPASST.',
      );
    }
    if (dto.type === CopasstMeetingType.EXTRAORDINARY && !dto.reason?.trim()) {
      throw this.validation(
        'reason',
        'Describe el motivo de la reunión extraordinaria.',
      );
    }
    const meetings = this.dataSource.getRepository(CopasstMeeting);
    await meetings.save(
      meetings.create({
        id: randomUUID(),
        periodId,
        type: dto.type,
        scheduledAt: new Date(dto.scheduledAt),
        location: dto.location.trim(),
        reason: dto.reason?.trim() || null,
        status: CopasstMeetingStatus.SCHEDULED,
        attendees: [],
        quorumRule: null,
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
    dto: RecordCopasstAttendanceDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const meetings = manager.getRepository(CopasstMeeting);
      const meeting = await meetings.findOne({
        where: { id: meetingId, period: { companyId } },
        relations: { period: { members: true } },
        lock: COPASST_MEETING_WRITE_LOCK,
      });
      if (!meeting) throw new NotFoundException();
      if (meeting.status !== CopasstMeetingStatus.SCHEDULED) {
        throw this.validation(
          'status',
          'Solo una reunión programada admite cambios de asistencia.',
        );
      }
      const checkedAt = new Date(dto.checkedAt);
      const minutesSinceScheduled = Math.floor(
        (checkedAt.getTime() - meeting.scheduledAt.getTime()) / 60000,
      );
      if (minutesSinceScheduled < 0) {
        throw this.validation(
          'checked_at',
          'La verificación no puede ser anterior a la reunión.',
        );
      }
      if (checkedAt > new Date()) {
        throw this.validation(
          'checked_at',
          'La verificación de asistencia no puede quedar en el futuro.',
        );
      }
      this.validateMeetingAttendees(meeting.period.members, dto.attendees);
      const principalSeats = meeting.period.members.filter(
        (member) => member.seatType === CopasstSeatType.PRINCIPAL,
      ).length;
      const quorum = evaluateCopasstQuorum(
        principalSeats,
        dto.attendees.length,
        minutesSinceScheduled,
      );
      meeting.attendees = dto.attendees.map((attendee) => ({
        memberId: attendee.memberId,
        replacesMemberId: attendee.replacesMemberId ?? null,
      }));
      meeting.quorumCheckedAt = checkedAt;
      meeting.quorumRule = quorum.valid ? quorum.rule : null;
      await meetings.save(meeting);
      return this.findViewWithManager(manager, companyId, meeting.periodId);
    });
  }

  async saveMeetingMinute(
    companyId: string,
    actorId: string,
    meetingId: string,
    dto: SaveCopasstMinuteDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const meetings = manager.getRepository(CopasstMeeting);
      const meeting = await meetings.findOne({
        where: { id: meetingId, period: { companyId } },
        relations: { minutes: true },
        lock: COPASST_MEETING_WRITE_LOCK,
      });
      if (!meeting) throw new NotFoundException();
      if (!meeting.quorumRule || !meeting.quorumCheckedAt) {
        throw this.validation(
          'quorum',
          'Registra una verificación válida de cuórum antes del acta.',
        );
      }
      const minutes = manager.getRepository(CopasstMeetingMinute);
      await minutes.save(
        minutes.create({
          id: randomUUID(),
          meetingId,
          version:
            Math.max(0, ...meeting.minutes.map((minute) => minute.version)) + 1,
          agenda: dto.agenda.trim(),
          discussion: dto.discussion.trim(),
          decisions: dto.decisions.trim(),
          createdBy: actorId,
        }),
      );
      await meetings.update(meeting.id, {
        status: CopasstMeetingStatus.HELD,
        heldAt: meeting.quorumCheckedAt,
      });
      return this.findViewWithManager(manager, companyId, meeting.periodId);
    });
  }

  async createCommitment(
    companyId: string,
    actorId: string,
    meetingId: string,
    dto: CreateCopasstCommitmentDto,
  ) {
    const meeting = await this.findMeeting(companyId, meetingId);
    if (meeting.status !== CopasstMeetingStatus.HELD) {
      throw this.validation(
        'meeting_id',
        'Guarda el acta de la reunión antes de registrar compromisos.',
      );
    }
    if (dto.dueOn < meeting.scheduledAt.toISOString().slice(0, 10)) {
      throw this.validation(
        'due_on',
        'La fecha límite no puede ser anterior a la reunión.',
      );
    }
    const commitments = this.dataSource.getRepository(CopasstCommitment);
    await commitments.save(
      commitments.create({
        id: randomUUID(),
        meetingId,
        description: dto.description.trim(),
        responsibleName: dto.responsibleName.trim(),
        dueOn: dto.dueOn,
        status: CopasstCommitmentStatus.OPEN,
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
    dto: FollowUpCopasstCommitmentDto,
  ) {
    const commitments = this.dataSource.getRepository(CopasstCommitment);
    const commitment = await commitments.findOne({
      where: { id: commitmentId, meeting: { period: { companyId } } },
      relations: { meeting: true },
    });
    if (!commitment) throw new NotFoundException();
    if (
      commitment.lastFollowedOn &&
      dto.followedOn < commitment.lastFollowedOn
    ) {
      throw this.validation(
        'followed_on',
        'El seguimiento no puede ser anterior al último registro.',
      );
    }
    if (dto.followedOn > new Date().toISOString().slice(0, 10)) {
      throw this.validation(
        'followed_on',
        'El seguimiento no puede quedar en el futuro.',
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
    dto: CreateCopasstTrainingDto,
  ) {
    const period = await this.periodRepository.findOne({
      where: { id: periodId, companyId },
      relations: { members: true },
    });
    if (!period) throw new NotFoundException();
    this.assertStatus(period, CopasstPeriodStatus.FORMED);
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
    const trainings = this.dataSource.getRepository(CopasstTraining);
    await trainings.save(
      trainings.create({
        id: randomUUID(),
        periodId,
        topic: dto.topic.trim(),
        provider: dto.provider.trim(),
        completedOn: dto.completedOn,
        durationMinutes: dto.durationMinutes,
        attendeeMemberIds: dto.attendeeMemberIds,
        notes: dto.notes?.trim() || null,
        createdBy: actorId,
      }),
    );
    return this.findView(companyId, periodId);
  }

  async createReport(
    companyId: string,
    actorId: string,
    periodId: string,
    dto: CreateCopasstReportDto,
  ) {
    const period = await this.findPeriod(companyId, periodId);
    this.assertStatus(period, CopasstPeriodStatus.FORMED);
    if (dto.periodFrom > dto.periodTo) {
      throw this.validation(
        'period_to',
        'La fecha final debe ser igual o posterior a la inicial.',
      );
    }
    const today = new Date().toISOString().slice(0, 10);
    if (
      dto.periodFrom < period.termStartsOn ||
      dto.periodTo > period.termEndsOn ||
      dto.issuedOn < dto.periodTo ||
      dto.issuedOn > today
    ) {
      throw this.validation(
        'period_from',
        'El informe debe cubrir fechas del período y no puede emitirse en el futuro.',
      );
    }
    const reports = this.dataSource.getRepository(CopasstReport);
    await reports.save(
      reports.create({
        id: randomUUID(),
        periodId,
        title: dto.title.trim(),
        periodFrom: dto.periodFrom,
        periodTo: dto.periodTo,
        issuedOn: dto.issuedOn,
        summary: dto.summary.trim(),
        recommendations: dto.recommendations.trim(),
        createdBy: actorId,
      }),
    );
    return this.findView(companyId, periodId);
  }

  async assertPeriod(companyId: string, periodId: string) {
    return this.findPeriod(companyId, periodId);
  }

  async assertCommitment(companyId: string, commitmentId: string) {
    const commitment = await this.dataSource
      .getRepository(CopasstCommitment)
      .findOne({
        where: { id: commitmentId, meeting: { period: { companyId } } },
        relations: { meeting: { period: true } },
      });
    if (!commitment) throw new NotFoundException();
    return commitment;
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
    const period = await manager.getRepository(CopasstPeriod).findOne({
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
    const currentHeadcount = await this.countActiveEmployees(
      companyId,
      period.scopeWorkCenterIds,
      manager.getRepository(Employee),
    );
    const investigationParticipations =
      await this.findInvestigationParticipations(companyId, manager);
    return this.periodView(
      period,
      currentHeadcount,
      investigationParticipations,
    );
  }

  private periodView(
    period: CopasstPeriod,
    currentHeadcount: number,
    investigationParticipations: InvestigationTeamParticipant[],
  ) {
    const voted =
      period.electors?.filter((elector) => elector.votedAt).length ?? 0;
    return {
      id: period.id,
      name: period.name,
      scope_type: period.scopeType,
      work_center_ids: period.scopeWorkCenterIds,
      election_mode: period.electionMode,
      status: period.status,
      term_starts_on: period.termStartsOn,
      term_ends_on: period.termEndsOn,
      headcount_snapshot: period.headcountSnapshot,
      current_headcount: currentHeadcount,
      headcount_changed:
        period.headcountSnapshot !== null &&
        period.headcountSnapshot !== currentHeadcount,
      seats_per_representation: period.seatsPerRepresentation,
      call_opens_at: period.callOpensAt,
      call_closes_at: period.callClosesAt,
      voting_opens_at: period.votingOpensAt,
      voting_closes_at: period.votingClosesAt,
      scrutiny_recorded_at: period.scrutinyRecordedAt,
      formed_at: period.formedAt,
      census: {
        eligible: period.electors?.length ?? 0,
        voted,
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
      })),
      meetings: (period.meetings ?? [])
        .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
        .map((meeting) => ({
          id: meeting.id,
          type: meeting.type,
          scheduled_at: meeting.scheduledAt,
          location: meeting.location,
          reason: meeting.reason,
          status: meeting.status,
          attendees: meeting.attendees.map((attendee) => ({
            member_id: attendee.memberId,
            replaces_member_id: attendee.replacesMemberId,
          })),
          quorum_rule: meeting.quorumRule,
          quorum_checked_at: meeting.quorumCheckedAt,
          held_at: meeting.heldAt,
          minutes: (meeting.minutes ?? [])
            .sort((a, b) => b.version - a.version)
            .map((minute) => ({
              id: minute.id,
              version: minute.version,
              agenda: minute.agenda,
              discussion: minute.discussion,
              decisions: minute.decisions,
              created_at: minute.createdAt,
            })),
          commitments: (meeting.commitments ?? []).map((commitment) => ({
            id: commitment.id,
            description: commitment.description,
            responsible_name: commitment.responsibleName,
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
        notes: training.notes,
      })),
      reports: (period.reports ?? []).map((report) => ({
        id: report.id,
        title: report.title,
        period_from: report.periodFrom,
        period_to: report.periodTo,
        issued_on: report.issuedOn,
        summary: report.summary,
        recommendations: report.recommendations,
      })),
      investigation_participations: investigationParticipations
        .filter(
          (participant) =>
            participant.employeeId &&
            period.members?.some(
              (member) => member.employeeId === participant.employeeId,
            ) &&
            participant.investigation.event.occurredOn &&
            participant.investigation.event.occurredOn >= period.termStartsOn &&
            participant.investigation.event.occurredOn <= period.termEndsOn,
        )
        .map((participant) => ({
          investigation_id: participant.investigationId,
          event_id: participant.investigation.eventId,
          employee_id: participant.employeeId,
          full_name: participant.fullName,
          event_date: participant.investigation.event.occurredOn,
        })),
    };
  }

  private async validateScope(
    companyId: string,
    scope: CopasstScopeType,
    ids: string[],
  ) {
    if (scope === CopasstScopeType.COMPANY && ids.length > 0) {
      throw this.validation(
        'work_center_ids',
        'El alcance empresa no admite sedes específicas.',
      );
    }
    if (scope === CopasstScopeType.WORK_CENTERS && ids.length === 0) {
      throw this.validation(
        'work_center_ids',
        'Selecciona al menos una sede para este comité.',
      );
    }
    if (ids.length > 0) {
      const count = await this.workCenterRepository.count({
        where: { id: In(ids), companyId },
      });
      if (count !== ids.length) {
        throw this.validation(
          'work_center_ids',
          'Una o más sedes no pertenecen a la empresa activa.',
        );
      }
    }
  }

  private validateSchedule(mode: CopasstElectionMode, dto: OpenCopasstCallDto) {
    const callOpen = new Date(dto.callOpensAt);
    const callClose = new Date(dto.callClosesAt);
    if (callOpen >= callClose) {
      throw this.validation(
        'call_closes_at',
        'El cierre de convocatoria debe ser posterior a su apertura.',
      );
    }
    if (mode === CopasstElectionMode.MANAGED) {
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

  private validateComposition(period: CopasstPeriod, dto: FormCopasstDto) {
    const seats = period.seatsPerRepresentation ?? 0;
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
          member.representation === CopasstRepresentation.WORKERS &&
          !candidates.has(member.employeeId),
      )
    ) {
      throw this.validation(
        'members',
        'Los representantes de trabajadores deben provenir de las candidaturas.',
      );
    }
    for (const representation of Object.values(CopasstRepresentation)) {
      for (const seatType of Object.values(CopasstSeatType)) {
        const group = dto.members.filter(
          (member) =>
            member.representation === representation &&
            member.seatType === seatType,
        );
        if (
          group.length !== seats ||
          new Set(group.map((member) => member.seatOrder)).size !== seats
        ) {
          throw this.validation(
            'members',
            `La composición exige ${seats} ${seatType} por la representación ${representation}.`,
          );
        }
      }
    }
  }

  private async countActiveEmployees(
    companyId: string,
    workCenterIds: string[],
    repository = this.employeeRepository,
  ) {
    return repository.count({
      where: {
        isActive: true,
        workerType: WorkerType.EMPLOYEE,
        workCenter: {
          companyId,
          ...(workCenterIds.length ? { id: In(workCenterIds) } : {}),
        },
      },
    });
  }

  private async findMeeting(companyId: string, meetingId: string) {
    const meeting = await this.dataSource
      .getRepository(CopasstMeeting)
      .findOne({
        where: { id: meetingId, period: { companyId } },
      });
    if (!meeting) throw new NotFoundException();
    return meeting;
  }

  private async findInvestigationParticipations(
    companyId: string,
    manager = this.dataSource.manager,
  ) {
    const participants = await manager
      .getRepository(InvestigationTeamParticipant)
      .find({
        where: {
          role: InvestigationParticipantRole.COPASST_OR_VIGIA,
          investigation: { companyId },
        },
        relations: { investigation: { event: true } },
      });
    return participants.filter(
      (participant) =>
        participant.teamVersion === participant.investigation.teamVersion,
    );
  }

  private validateMeetingAttendees(
    members: CopasstMember[],
    attendees: RecordCopasstAttendanceDto['attendees'],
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
      if (member.seatType === CopasstSeatType.PRINCIPAL) {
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
        replaced.seatType !== CopasstSeatType.PRINCIPAL ||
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

  private termEnd(startsOn: string): string {
    const start = new Date(`${startsOn}T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCFullYear(end.getUTCFullYear() + 2);
    end.setUTCDate(end.getUTCDate() - 1);
    return end.toISOString().slice(0, 10);
  }

  private assertStatus(period: CopasstPeriod, expected: CopasstPeriodStatus) {
    if (period.status !== expected) {
      throw this.validation(
        'status',
        `La operación requiere el estado ${expected}.`,
      );
    }
  }

  private async findElectorByToken(token: string) {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException();
    const elector = await this.dataSource
      .getRepository(CopasstElector)
      .findOne({
        where: { tokenHash: this.tokenService.hash(token) },
        relations: { period: { candidates: true } },
      });
    if (!elector) throw new NotFoundException();
    return elector;
  }

  private assertTokenUsable(elector: CopasstElector) {
    const period = elector.period;
    const now = new Date();
    if (
      period.status !== CopasstPeriodStatus.VOTING_OPEN ||
      elector.votedAt ||
      !period.votingOpensAt ||
      period.votingOpensAt > now ||
      !elector.tokenExpiresAt ||
      elector.tokenExpiresAt <= now
    ) {
      throw this.validation(
        'token',
        'El enlace de votación no está vigente o ya fue utilizado.',
      );
    }
  }

  private validation(field: string, message: string) {
    return new ValidationException([{ field, message }]);
  }
}
