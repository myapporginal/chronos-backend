import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkerType } from '@modules/organization-structure/employees/employee-affiliation';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import {
  CreateCoexistencePeriodDto,
  FormCoexistenceCommitteeDto,
  OpenCoexistenceCallDto,
  RecordExternalCoexistenceResultsDto,
  SaveCoexistenceCandidatesDto,
} from './coexistence.dto';
import {
  CoexistenceElectionMode,
  CoexistencePeriodStatus,
  CoexistenceRepresentation,
  CoexistenceScopeType,
  CoexistenceSeatType,
  getCoexistenceSeatRequirement,
  getNextCoexistenceStage,
} from './coexistence.types';
import { CoexistenceVotingTokenService } from './coexistence-voting-token.service';
import { CoexistenceBallot } from './entities/coexistence-ballot.entity';
import { CoexistenceCandidate } from './entities/coexistence-candidate.entity';
import { CoexistenceElector } from './entities/coexistence-elector.entity';
import { CoexistenceMember } from './entities/coexistence-member.entity';
import { CoexistencePeriod } from './entities/coexistence-period.entity';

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
        lock: { mode: 'pessimistic_write' },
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
        lock: { mode: 'pessimistic_write' },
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
        lock: { mode: 'pessimistic_write' },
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
        lock: { mode: 'pessimistic_write' },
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
        lock: { mode: 'pessimistic_write' },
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
        lock: { mode: 'pessimistic_write' },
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
