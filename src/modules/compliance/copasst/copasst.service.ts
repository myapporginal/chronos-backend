import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkerType } from '@modules/organization-structure/employees/employee-affiliation';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Injectable } from '@nestjs/common';
import { DataSource, In, Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import {
  CreateCopasstPeriodDto,
  FormCopasstDto,
  OpenCopasstCallDto,
  RecordExternalCopasstResultsDto,
  SaveCopasstCandidatesDto,
} from './copasst.dto';
import {
  CopasstElectionMode,
  CopasstPeriodStatus,
  CopasstRepresentation,
  CopasstScopeType,
  CopasstSeatType,
  getCopasstSeatRequirement,
  getNextCopasstStage,
} from './copasst.types';
import { CopasstBallot } from './entities/copasst-ballot.entity';
import { CopasstCandidate } from './entities/copasst-candidate.entity';
import { CopasstElector } from './entities/copasst-elector.entity';
import { CopasstMember } from './entities/copasst-member.entity';
import { CopasstPeriod } from './entities/copasst-period.entity';
import { CopasstVotingTokenService } from './copasst-voting-token.service';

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
      },
      order: { createdAt: 'DESC' },
    });
    const currentHeadcount = await this.countActiveEmployees(companyId, []);
    return {
      current_headcount: currentHeadcount,
      periods: periods.map((period) =>
        this.periodView(period, currentHeadcount),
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
        lock: { mode: 'pessimistic_write' },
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
        lock: { mode: 'pessimistic_write' },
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
        lock: { mode: 'pessimistic_write' },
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
    const elector = await this.findElectorByToken(token, false);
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
        lock: { mode: 'pessimistic_write' },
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
        lock: { mode: 'pessimistic_write' },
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
        lock: { mode: 'pessimistic_write' },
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
    const period = await manager.getRepository(CopasstPeriod).findOne({
      where: { id: periodId, companyId },
      relations: {
        electors: true,
        candidates: { ballots: true },
        members: true,
      },
    });
    if (!period) throw new NotFoundException();
    const currentHeadcount = await this.countActiveEmployees(
      companyId,
      period.scopeWorkCenterIds,
      manager.getRepository(Employee),
    );
    return this.periodView(period, currentHeadcount);
  }

  private periodView(period: CopasstPeriod, currentHeadcount: number) {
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

  private async findElectorByToken(token: string, lock: boolean) {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException();
    const elector = await this.dataSource
      .getRepository(CopasstElector)
      .findOne({
        where: { tokenHash: this.tokenService.hash(token) },
        relations: { period: { candidates: true } },
        ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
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
