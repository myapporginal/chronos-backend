import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { In, Repository } from 'typeorm';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { InterventionLevel } from '@modules/risk-management/common/utils/enums';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import {
  ConfirmPublicAttendanceDto,
  RegisterTrainingEvaluationDto,
  RegisterManualAttendanceDto,
} from './dtos/attendance.dto';
import { UpsertTrainingDto } from './dtos/upsert-training.dto';
import { SstTraining } from './entities/sst-training.entity';
import { TrainingAttendanceLink } from './entities/training-attendance-link.entity';
import { TrainingParticipant } from './entities/training-participant.entity';
import { TrainingAttendanceTokenService } from './services/training-attendance-token.service';
import { evaluateTrainingCoverage } from './services/training-coverage-evaluator';
import { evaluateTrainingProgram } from './services/training-program-evaluator';
import { SharedComplianceDomain } from '../cycles/services/shared-standard-context';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import {
  AttendanceMethod,
  TRAINING_CONFIRMATION_STATEMENT,
  TrainingStatus,
  TrainingEvaluationResult,
} from './types/training.types';

type LoadedTraining = SstTraining & {
  participants: Array<TrainingParticipant & { employee: Employee }>;
  risks: RiskAssessment[];
  attendanceLinks: TrainingAttendanceLink[];
};

@Injectable()
export class TrainingService {
  constructor(
    @InjectRepository(SstTraining)
    private readonly trainingRepository: Repository<SstTraining>,
    @InjectRepository(TrainingParticipant)
    private readonly participantRepository: Repository<TrainingParticipant>,
    @InjectRepository(TrainingAttendanceLink)
    private readonly linkRepository: Repository<TrainingAttendanceLink>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(RiskAssessment)
    private readonly riskRepository: Repository<RiskAssessment>,
    @InjectRepository(Company)
    private readonly companyRepository: Repository<Company>,
    private readonly tokenService: TrainingAttendanceTokenService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async getOverview(companyId: string) {
    const [trainings, workers, priorityRisks, context] = await Promise.all([
      this.loadTrainings(companyId),
      this.employeeRepository
        .createQueryBuilder('employee')
        .innerJoinAndSelect('employee.workCenter', 'workCenter')
        .where('workCenter.company_id = :companyId', { companyId })
        .andWhere('employee.is_active = true')
        .orderBy('employee.first_name', 'ASC')
        .addOrderBy('employee.last_name', 'ASC')
        .getMany(),
      this.riskRepository.find({
        where: {
          companyId,
          interventionLevel: In([InterventionLevel.I, InterventionLevel.II]),
        },
        relations: { hazard: true },
        order: { interventionLevel: 'ASC', nr: 'DESC' },
      }),
      this.standardContext.resolve(
        companyId,
        new Date(),
        SharedComplianceDomain.TRAINING,
      ),
    ]);
    const views = trainings.map((training) => this.toTrainingView(training));
    const coverageValues = views.map(
      (training) => training.coverage.coverage_percentage,
    );
    const year = new Date().getFullYear();
    const program = evaluateTrainingProgram(
      context.applicableArticle,
      year,
      workers.map((worker) => worker.id),
      priorityRisks.map((risk) => risk.id),
      trainings.map((training) => ({
        scheduledAt: training.scheduledAt,
        status: training.status,
        participantIds: training.participants.map((item) => item.employeeId),
        riskIds: training.risks.map((risk) => risk.id),
      })),
    );

    return {
      summary: {
        scheduled_count: trainings.filter(
          (item) => item.status === TrainingStatus.SCHEDULED,
        ).length,
        completed_count: trainings.filter(
          (item) => item.status === TrainingStatus.COMPLETED,
        ).length,
        pending_attendance_count: views.filter(
          (item) =>
            item.status !== TrainingStatus.CANCELLED &&
            item.coverage.coverage_percentage < 100 &&
            new Date(item.scheduled_at) <= new Date(),
        ).length,
        average_coverage_percentage:
          coverageValues.length === 0
            ? 0
            : Math.round(
                coverageValues.reduce((sum, value) => sum + value, 0) /
                  coverageValues.length,
              ),
      },
      trainings: views,
      workers: workers.map((worker) => this.toWorkerView(worker)),
      priority_risks: priorityRisks.map((risk) => this.toRiskView(risk)),
      program_readiness: {
        status: program.status,
        activity_count: program.activityCount,
        missing_worker_count: program.missingWorkerIds.length,
        missing_priority_risk_count: program.missingPriorityRiskIds.length,
        requires_all_levels: program.requiresAllLevels,
      },
      standard_context: {
        applicable_article: context.applicableArticle,
        standard_codes: context.standardCodes,
      },
      validation_scope:
        'Los indicadores reflejan registros de programación y asistencia; no certifican el cumplimiento.',
    };
  }

  async upsert(
    companyId: string,
    userId: string,
    trainingId: string,
    dto: UpsertTrainingDto,
  ) {
    const existing = await this.trainingRepository.findOne({
      where: { id: trainingId, companyId },
      relations: { participants: true },
    });
    if (existing?.status === TrainingStatus.COMPLETED) {
      throw new ValidationException([
        {
          field: 'training_id',
          message: 'Una capacitación finalizada no se puede editar.',
        },
      ]);
    }

    const scheduledAt = new Date(dto.scheduledAt);
    const [participants, risks] = await Promise.all([
      this.findValidParticipants(companyId, dto.participantIds, scheduledAt),
      this.findValidRisks(companyId, dto.riskAssessmentIds),
    ]);

    await this.trainingRepository.manager.transaction(async (manager) => {
      const trainingRepo = manager.getRepository(SstTraining);
      const participantRepo = manager.getRepository(TrainingParticipant);
      const training = trainingRepo.create({
        ...(existing ?? { id: trainingId, companyId, createdBy: userId }),
        title: dto.title.trim(),
        objective: dto.objective.trim(),
        scheduledAt,
        durationMinutes: dto.durationMinutes,
        modality: dto.modality,
        location: dto.location?.trim() || null,
        facilitator: dto.facilitator.trim(),
        risks,
      });
      await trainingRepo.save(training);

      const previous = existing?.participants ?? [];
      const nextIds = new Set(participants.map((employee) => employee.id));
      const removedWithAttendance = previous.find(
        (participant) =>
          !nextIds.has(participant.employeeId) && participant.attendedAt,
      );
      if (removedWithAttendance) {
        throw new ValidationException([
          {
            field: 'participant_ids',
            message:
              'No puedes retirar una persona que ya tiene asistencia registrada.',
          },
        ]);
      }
      const previousIds = new Set(
        previous.map((participant) => participant.employeeId),
      );
      const removable = previous.filter(
        (participant) => !nextIds.has(participant.employeeId),
      );
      if (removable.length > 0) await participantRepo.softRemove(removable);
      await participantRepo.save(
        participants
          .filter((employee) => !previousIds.has(employee.id))
          .map((employee) =>
            participantRepo.create({
              id: randomUUID(),
              trainingId,
              employeeId: employee.id,
              attendedAt: null,
              attendanceMethod: null,
              confirmedBy: null,
              confirmationStatement: null,
              evaluationResult: TrainingEvaluationResult.PENDING,
              evaluatedAt: null,
              evaluatedBy: null,
            }),
          ),
      );
    });

    return this.getOverview(companyId);
  }

  async createAttendanceLink(
    companyId: string,
    userId: string,
    trainingId: string,
  ) {
    const training = await this.requireTraining(companyId, trainingId);
    if (training.status === TrainingStatus.CANCELLED) {
      throw new ValidationException([
        {
          field: 'training_id',
          message:
            'No se puede habilitar asistencia para una capacitación cancelada.',
        },
      ]);
    }
    const generated = this.tokenService.generate(training.scheduledAt);
    await this.linkRepository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(TrainingAttendanceLink);
      await repository
        .createQueryBuilder()
        .update()
        .set({ revokedAt: new Date() })
        .where('training_id = :trainingId AND revoked_at IS NULL', {
          trainingId,
        })
        .execute();
      await repository.save(
        repository.create({
          id: randomUUID(),
          trainingId,
          tokenHash: generated.tokenHash,
          expiresAt: generated.expiresAt,
          revokedAt: null,
          createdBy: userId,
        }),
      );
    });
    return { token: generated.token, expires_at: generated.expiresAt };
  }

  async registerManualAttendance(
    companyId: string,
    userId: string,
    trainingId: string,
    dto: RegisterManualAttendanceDto,
  ) {
    const training = await this.requireTraining(companyId, trainingId, true);
    this.assertAttendanceCanStart(training);
    const participant = training.participants.find(
      (item) => item.employeeId === dto.employeeId,
    );
    if (!participant) {
      throw new ValidationException([
        {
          field: 'employee_id',
          message: 'La persona no está convocada a esta capacitación.',
        },
      ]);
    }
    if (!participant.attendedAt) {
      participant.attendedAt = new Date();
      participant.attendanceMethod = AttendanceMethod.MANUAL;
      participant.confirmedBy = userId;
      participant.confirmationStatement = TRAINING_CONFIRMATION_STATEMENT;
      await this.participantRepository.save(participant);
    }
    return this.getOverview(companyId);
  }

  async complete(companyId: string, trainingId: string) {
    const training = await this.requireTraining(companyId, trainingId);
    this.assertAttendanceCanStart(training);
    if (training.status !== TrainingStatus.COMPLETED) {
      training.status = TrainingStatus.COMPLETED;
      training.completedAt = new Date();
      await this.trainingRepository.save(training);
    }
    return this.getOverview(companyId);
  }

  async registerEvaluation(
    companyId: string,
    userId: string,
    trainingId: string,
    employeeId: string,
    dto: RegisterTrainingEvaluationDto,
  ) {
    if (dto.result === TrainingEvaluationResult.PENDING) {
      throw new ValidationException([
        {
          field: 'result',
          message: 'Selecciona si la persona aprobó o no aprobó.',
        },
      ]);
    }
    const training = await this.requireTraining(companyId, trainingId, true);
    const participant = training.participants.find(
      (item) => item.employeeId === employeeId,
    );
    if (!participant) {
      throw new ValidationException([
        {
          field: 'employee_id',
          message: 'La persona no está convocada a esta capacitación.',
        },
      ]);
    }
    if (!participant.attendedAt) {
      throw new ValidationException([
        {
          field: 'employee_id',
          message: 'Registra primero la asistencia de la persona.',
        },
      ]);
    }
    participant.evaluationResult = dto.result;
    participant.evaluatedAt = new Date();
    participant.evaluatedBy = userId;
    await this.participantRepository.save(participant);
    return this.getOverview(companyId);
  }

  async previewPublic(token: string) {
    const link = await this.findPublicLink(token);
    return {
      company_name: link.training.company.name,
      title: link.training.title,
      objective: link.training.objective,
      scheduled_at: link.training.scheduledAt,
      modality: link.training.modality,
      location: link.training.location,
      confirmation_open:
        link.training.status !== TrainingStatus.CANCELLED &&
        this.tokenService.canConfirm(
          link.training.scheduledAt,
          link.expiresAt,
          link.revokedAt,
        ),
      confirmation_statement: TRAINING_CONFIRMATION_STATEMENT,
    };
  }

  async confirmPublic(token: string, dto: ConfirmPublicAttendanceDto) {
    const link = await this.findPublicLink(token, true);
    if (
      link.training.status === TrainingStatus.CANCELLED ||
      !this.tokenService.canConfirm(
        link.training.scheduledAt,
        link.expiresAt,
        link.revokedAt,
      )
    ) {
      throw new ValidationException([
        {
          field: 'token',
          message: 'El enlace todavía no está disponible o ya venció.',
        },
      ]);
    }
    const normalizedDocument = dto.documentNumber.replace(/\s/g, '');
    const participant = link.training.participants.find(
      (item) => item.employee.documentNumber === normalizedDocument,
    );
    if (!participant) {
      throw new ValidationException([
        {
          field: 'document_number',
          message: 'No fue posible confirmar la asistencia con estos datos.',
        },
      ]);
    }
    const alreadyConfirmed = Boolean(participant.attendedAt);
    if (!participant.attendedAt) {
      participant.attendedAt = new Date();
      participant.attendanceMethod = AttendanceMethod.PUBLIC_LINK;
      participant.confirmedBy = null;
      participant.confirmationStatement = TRAINING_CONFIRMATION_STATEMENT;
      await this.participantRepository.save(participant);
    }
    return {
      first_name: participant.employee.firstName,
      result: alreadyConfirmed ? 'already_confirmed' : 'confirmed',
      attended_at: participant.attendedAt,
    };
  }

  private async loadTrainings(companyId: string): Promise<LoadedTraining[]> {
    return this.trainingRepository.find({
      where: { companyId },
      relations: {
        participants: { employee: true },
        risks: { hazard: true },
        attendanceLinks: true,
      },
      order: { scheduledAt: 'DESC' },
    }) as Promise<LoadedTraining[]>;
  }

  private async requireTraining(
    companyId: string,
    trainingId: string,
    detailed = false,
  ) {
    const training = await this.trainingRepository.findOne({
      where: { id: trainingId, companyId },
      relations: detailed ? { participants: { employee: true } } : undefined,
    });
    if (!training) {
      throw new NotFoundException([
        { field: 'training_id', message: 'La capacitación no fue encontrada.' },
      ]);
    }
    return training as LoadedTraining;
  }

  private async findValidParticipants(
    companyId: string,
    ids: string[],
    scheduledAt: Date,
  ) {
    const employees = await this.employeeRepository
      .createQueryBuilder('employee')
      .innerJoinAndSelect('employee.workCenter', 'workCenter')
      .where('workCenter.company_id = :companyId', { companyId })
      .andWhere('employee.id IN (:...ids)', { ids })
      .getMany();
    const date = scheduledAt.toISOString().slice(0, 10);
    const valid = employees.filter(
      (employee) =>
        employee.entryDate <= date &&
        (!employee.exitDate || employee.exitDate >= date),
    );
    if (valid.length !== ids.length) {
      throw new ValidationException([
        {
          field: 'participant_ids',
          message:
            'Todas las personas deben pertenecer a la empresa y estar vinculadas en la fecha.',
        },
      ]);
    }
    return valid;
  }

  private async findValidRisks(companyId: string, ids: string[]) {
    if (ids.length === 0) return [];
    const risks = await this.riskRepository.find({
      where: {
        id: In(ids),
        companyId,
        interventionLevel: In([InterventionLevel.I, InterventionLevel.II]),
      },
    });
    if (risks.length !== ids.length) {
      throw new ValidationException([
        {
          field: 'risk_assessment_ids',
          message: 'Selecciona únicamente riesgos prioritarios de la empresa.',
        },
      ]);
    }
    return risks;
  }

  private async findPublicLink(token: string, participants = false) {
    if (!/^[a-f0-9]{64}$/.test(token)) {
      throw new NotFoundException([
        { field: 'token', message: 'El enlace no es válido.' },
      ]);
    }
    const link = await this.linkRepository.findOne({
      where: { tokenHash: this.tokenService.hash(token) },
      relations: {
        training: participants
          ? { company: true, participants: { employee: true } }
          : { company: true },
      },
    });
    if (!link) {
      throw new NotFoundException([
        { field: 'token', message: 'El enlace no es válido.' },
      ]);
    }
    return link;
  }

  private assertAttendanceCanStart(training: SstTraining): void {
    const opensAt = new Date(training.scheduledAt);
    opensAt.setUTCMinutes(opensAt.getUTCMinutes() - 30);
    if (training.status === TrainingStatus.CANCELLED || new Date() < opensAt) {
      throw new ValidationException([
        {
          field: 'training_id',
          message: 'La asistencia se habilita 30 minutos antes de iniciar.',
        },
      ]);
    }
  }

  private toTrainingView(training: LoadedTraining) {
    const evaluation = evaluateTrainingCoverage(
      training.participants.map((item) => item.employeeId),
      training.participants
        .filter((item) => item.attendedAt)
        .map((item) => item.employeeId),
    );
    const activeLink = training.attendanceLinks
      .filter((link) => !link.revokedAt && link.expiresAt >= new Date())
      .sort(
        (left, right) => right.createdAt.getTime() - left.createdAt.getTime(),
      )[0];
    return {
      id: training.id,
      title: training.title,
      objective: training.objective,
      scheduled_at: training.scheduledAt,
      duration_minutes: training.durationMinutes,
      modality: training.modality,
      location: training.location,
      facilitator: training.facilitator,
      status: training.status,
      completed_at: training.completedAt,
      participants: training.participants.map((participant) => ({
        ...this.toWorkerView(participant.employee),
        attended_at: participant.attendedAt,
        attendance_method: participant.attendanceMethod,
        evaluation_result: participant.evaluationResult,
        evaluated_at: participant.evaluatedAt,
      })),
      risks: training.risks.map((risk) => this.toRiskView(risk)),
      coverage: {
        invited_count: evaluation.invitedCount,
        attended_count: evaluation.attendedCount,
        coverage_percentage: evaluation.coveragePercentage,
        evidence_status: evaluation.evidenceStatus,
      },
      attendance_link: {
        active: Boolean(activeLink),
        expires_at: activeLink?.expiresAt ?? null,
      },
    };
  }

  private toWorkerView(worker: Employee) {
    return {
      id: worker.id,
      first_name: worker.firstName,
      last_name: worker.lastName,
      document_number: worker.documentNumber,
      worker_type: worker.workerType,
    };
  }

  private toRiskView(risk: RiskAssessment) {
    return {
      id: risk.id,
      hazard_name: risk.hazard?.name ?? 'Peligro sin nombre',
      process_name: risk.processName,
      activity: risk.activity,
      intervention_level: risk.interventionLevel,
    };
  }
}
