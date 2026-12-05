import { ForbiddenException } from '@common/exceptions/forbidden.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import {
  ControlStatus,
  InterventionLevel,
} from '@modules/risk-management/common/utils/enums';
import { ControlMeasure } from '@modules/risk-management/control-measures/control-measure.entity';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Between, DataSource, In, IsNull, Repository } from 'typeorm';
import { InvestigationAction } from '../incidents/entities/investigation-action.entity';
import {
  InvestigationActionStatus,
  InvestigationStatus,
} from '../incidents/types/work-event.types';
import { ConflictException } from '@common/exceptions/conflict.exception';
import { LegalRepresentative } from '../legal-representative/entities/legal-representative.entity';
import { SharedComplianceDomain } from '../cycles/services/shared-standard-context';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { SstTraining } from '../trainings/entities/sst-training.entity';
import { TrainingStatus } from '../trainings/types/training.types';
import {
  IncorporateSuggestionDto,
  UpsertAnnualPlanDto,
  UpsertPlanActivityDto,
} from './dtos/annual-plan.dto';
import { AnnualPlanAcceptance } from './entities/annual-plan-acceptance.entity';
import { AnnualPlanActivity } from './entities/annual-plan-activity.entity';
import { AnnualPlan } from './entities/annual-plan.entity';
import { evaluateAnnualPlan } from './services/annual-plan-evaluator';
import { AnnualPlanSnapshotService } from './services/annual-plan-snapshot.service';
import {
  ANNUAL_PLAN_DECLARATION_TEXT,
  ANNUAL_PLAN_DECLARATION_VERSION,
  AnnualPlanStatus,
  PlanActivitySource,
  PlanActivityStatus,
} from './types/annual-plan.types';

export interface UploadedAnnualPlanFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class AnnualPlanService {
  constructor(
    @InjectRepository(AnnualPlan)
    private readonly planRepository: Repository<AnnualPlan>,
    @InjectRepository(AnnualPlanActivity)
    private readonly activityRepository: Repository<AnnualPlanActivity>,
    @InjectRepository(AnnualPlanAcceptance)
    private readonly acceptanceRepository: Repository<AnnualPlanAcceptance>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(SstTraining)
    private readonly trainingRepository: Repository<SstTraining>,
    @InjectRepository(RiskAssessment)
    private readonly riskRepository: Repository<RiskAssessment>,
    @InjectRepository(ControlMeasure)
    private readonly controlMeasureRepository: Repository<ControlMeasure>,
    @InjectRepository(InvestigationAction)
    private readonly investigationActionRepository: Repository<InvestigationAction>,
    @InjectRepository(LegalRepresentative)
    private readonly representativeRepository: Repository<LegalRepresentative>,
    @InjectRepository(Company)
    private readonly companyRepository: Repository<Company>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
    private readonly snapshotService: AnnualPlanSnapshotService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async getOverview(companyId: string, userId: string, requestedYear?: number) {
    const year = this.validateYear(requestedYear ?? new Date().getFullYear());
    const [
      plan,
      workers,
      trainings,
      measures,
      investigationActions,
      representative,
      context,
    ] = await Promise.all([
      this.planRepository.findOne({
        where: { companyId, year },
        relations: {
          activities: true,
          acceptances: { acceptingUser: true },
        },
      }),
      this.employeeRepository
        .createQueryBuilder('employee')
        .innerJoinAndSelect('employee.workCenter', 'workCenter')
        .where('workCenter.company_id = :companyId', { companyId })
        .andWhere('employee.is_active = true')
        .orderBy('employee.first_name', 'ASC')
        .addOrderBy('employee.last_name', 'ASC')
        .getMany(),
      this.trainingRepository.find({
        where: {
          companyId,
          scheduledAt: Between(
            new Date(`${year}-01-01T00:00:00.000Z`),
            new Date(`${year}-12-31T23:59:59.999Z`),
          ),
        },
      }),
      this.controlMeasureRepository.find({
        where: {
          companyId,
          dueDate: Between(`${year}-01-01`, `${year}-12-31`),
        },
        relations: {
          riskAssessment: { hazard: true },
          responsible: true,
        },
        order: { dueDate: 'ASC' },
      }),
      this.investigationActionRepository.find({
        where: {
          dueOn: Between(`${year}-01-01`, `${year}-12-31`),
          annualPlanActivityId: IsNull(),
          investigation: {
            companyId,
            status: InvestigationStatus.CLOSED,
          },
        },
        relations: { investigation: { event: true } },
        order: { dueOn: 'ASC' },
      }),
      this.representativeRepository.findOne({
        where: { companyId },
        relations: { user: true },
      }),
      this.standardContext.resolve(
        companyId,
        `${year}-01-01`,
        SharedComplianceDomain.ANNUAL_PLAN,
      ),
    ]);

    const activities = plan?.activities ?? [];
    await this.attachEvidence(companyId, activities);
    const evaluation = evaluateAnnualPlan(activities);
    const incorporated = new Set(
      activities
        .filter((item) => item.sourceId)
        .map((item) => `${item.source}:${item.sourceId}`),
    );
    const latestAcceptance = plan?.acceptances
      .slice()
      .sort((left, right) => right.version - left.version)[0];

    return {
      year,
      plan: plan ? this.toPlanView(plan, evaluation.overdueActivityIds) : null,
      suggestions: [
        ...trainings
          .filter(
            (training) =>
              !incorporated.has(
                `${PlanActivitySource.TRAINING}:${training.id}`,
              ),
          )
          .map((training) => this.trainingSuggestion(training)),
        ...measures
          .filter(
            (measure) =>
              !incorporated.has(
                `${PlanActivitySource.CONTROL_MEASURE}:${measure.id}`,
              ),
          )
          .map((measure) => this.controlMeasureSuggestion(measure)),
        ...investigationActions.map((action) =>
          this.investigationActionSuggestion(action),
        ),
      ],
      workers: workers.map((worker) => ({
        id: worker.id,
        first_name: worker.firstName,
        last_name: worker.lastName,
        document_number: worker.documentNumber,
      })),
      summary: {
        activity_count: evaluation.activityCount,
        active_activity_count: evaluation.activeActivityCount,
        completed_count: evaluation.completedCount,
        overdue_count: evaluation.overdueCount,
        completion_percentage: evaluation.completionPercentage,
      },
      acceptance: {
        status: !plan
          ? 'missing_plan'
          : plan.status === AnnualPlanStatus.ACCEPTED
            ? 'accepted'
            : latestAcceptance
              ? 'revision_pending'
              : 'pending_acceptance',
        can_accept: Boolean(
          plan &&
          plan.activities.length > 0 &&
          plan.status === AnnualPlanStatus.DRAFT &&
          representative?.user.isActive &&
          representative.userId === userId,
        ),
        representative_name: representative
          ? `${representative.user.firstName} ${representative.user.lastName}`.trim()
          : null,
        latest: latestAcceptance
          ? {
              version: latestAcceptance.version,
              accepted_at: latestAcceptance.acceptedAt,
              accepted_by:
                `${latestAcceptance.acceptingUser.firstName} ${latestAcceptance.acceptingUser.lastName}`.trim(),
              is_current:
                plan?.status === AnnualPlanStatus.ACCEPTED &&
                latestAcceptance.version === plan.currentVersion,
            }
          : null,
        declaration: ANNUAL_PLAN_DECLARATION_TEXT,
      },
      standard_context: {
        applicable_article: context.applicableArticle,
        standard_codes: context.standardCodes,
      },
      validation_scope:
        'El avance refleja actividades y evidencias registradas; no certifica por sí mismo el cumplimiento.',
    };
  }

  async upsertPlan(
    companyId: string,
    userId: string,
    year: number,
    dto: UpsertAnnualPlanDto,
  ) {
    this.validateYear(year);
    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(AnnualPlan);
      let plan = await repository.findOne({ where: { companyId, year } });
      if (!plan) {
        plan = repository.create({
          id: randomUUID(),
          companyId,
          year,
          currentVersion: 1,
          status: AnnualPlanStatus.DRAFT,
          createdBy: userId,
          updatedBy: userId,
        });
      } else this.openRevision(plan, userId);
      plan.generalObjective = dto.generalObjective.trim();
      plan.generalGoal = dto.generalGoal.trim();
      plan.updatedBy = userId;
      await repository.save(plan);
    });
    return this.getOverview(companyId, userId, year);
  }

  async upsertActivity(
    companyId: string,
    userId: string,
    year: number,
    activityId: string,
    dto: UpsertPlanActivityDto,
  ) {
    const plan = await this.requirePlan(companyId, year);
    this.validateActivityDates(year, dto.startDate, dto.dueDate);
    await this.validateResponsible(companyId, dto.responsibleEmployeeId);
    await this.dataSource.transaction(async (manager) => {
      const plans = manager.getRepository(AnnualPlan);
      const activities = manager.getRepository(AnnualPlanActivity);
      const lockedPlan = await plans.findOneOrFail({
        where: { id: plan.id },
        lock: { mode: 'pessimistic_write' },
      });
      this.openRevision(lockedPlan, userId);
      await plans.save(lockedPlan);
      const existing = await activities.findOne({
        where: { id: activityId, planId: plan.id, companyId },
      });
      if (
        existing &&
        existing.source === PlanActivitySource.INVESTIGATION_ACTION
      ) {
        throw new ConflictException(
          'Esta actividad se actualiza desde el seguimiento de la investigación.',
        );
      }
      const activity =
        existing ??
        activities.create({
          id: activityId,
          planId: plan.id,
          companyId,
          source: PlanActivitySource.MANUAL,
          sourceId: null,
          createdBy: userId,
        });
      Object.assign(activity, {
        title: dto.title.trim(),
        objective: dto.objective.trim(),
        goal: dto.goal.trim(),
        responsibleEmployeeId: dto.responsibleEmployeeId ?? null,
        responsibleName: dto.responsibleName.trim(),
        resources: dto.resources.trim(),
        startDate: dto.startDate,
        dueDate: dto.dueDate,
        status: dto.status,
        completionDate:
          dto.status === PlanActivityStatus.COMPLETED
            ? (activity.completionDate ?? new Date().toISOString().slice(0, 10))
            : null,
        updatedBy: userId,
      });
      await activities.save(activity);
    });
    return this.getOverview(companyId, userId, year);
  }

  async incorporateSuggestion(
    companyId: string,
    userId: string,
    year: number,
    source: PlanActivitySource,
    sourceId: string,
    dto: IncorporateSuggestionDto,
  ) {
    if (
      ![
        PlanActivitySource.TRAINING,
        PlanActivitySource.PRIORITY_RISK,
        PlanActivitySource.CONTROL_MEASURE,
        PlanActivitySource.INVESTIGATION_ACTION,
      ].includes(source)
    ) {
      throw new ValidationException([
        { field: 'source', message: 'La sugerencia no es válida.' },
      ]);
    }
    const plan = await this.requirePlan(companyId, year);
    await this.validateResponsible(companyId, dto.responsibleEmployeeId);
    const existing = await this.activityRepository.findOne({
      where: { planId: plan.id, source, sourceId },
    });
    if (existing) return this.getOverview(companyId, userId, year);

    const suggestion =
      source === PlanActivitySource.TRAINING
        ? await this.requireTrainingSuggestion(companyId, year, sourceId)
        : source === PlanActivitySource.CONTROL_MEASURE
          ? await this.requireControlMeasureSuggestion(
              companyId,
              year,
              sourceId,
            )
          : source === PlanActivitySource.INVESTIGATION_ACTION
            ? await this.requireInvestigationActionSuggestion(
                companyId,
                year,
                sourceId,
              )
            : await this.requireRiskSuggestion(companyId, year, sourceId);
    await this.dataSource.transaction(async (manager) => {
      const plans = manager.getRepository(AnnualPlan);
      const lockedPlan = await plans.findOneOrFail({
        where: { id: plan.id },
        lock: { mode: 'pessimistic_write' },
      });
      this.openRevision(lockedPlan, userId);
      await plans.save(lockedPlan);
      const activity = await manager.getRepository(AnnualPlanActivity).save(
        manager.getRepository(AnnualPlanActivity).create({
          id: randomUUID(),
          planId: plan.id,
          companyId,
          source,
          sourceId,
          title: suggestion.title,
          objective: suggestion.objective,
          goal: suggestion.goal,
          responsibleEmployeeId: dto.responsibleEmployeeId ?? null,
          responsibleName:
            dto.responsibleName?.trim() || suggestion.responsibleName,
          resources: suggestion.resources,
          startDate: suggestion.startDate,
          dueDate: suggestion.dueDate,
          status: suggestion.status,
          completionDate: suggestion.completionDate,
          createdBy: userId,
          updatedBy: userId,
        }),
      );
      if (source === PlanActivitySource.INVESTIGATION_ACTION) {
        await manager.getRepository(InvestigationAction).update(sourceId, {
          annualPlanActivityId: activity.id,
          updatedBy: userId,
        });
      }
    });
    return this.getOverview(companyId, userId, year);
  }

  async uploadEvidence(
    companyId: string,
    userId: string,
    year: number,
    activityId: string,
    file: UploadedAnnualPlanFile,
  ) {
    const activity = await this.activityRepository.findOne({
      where: { id: activityId, companyId },
      relations: { plan: true },
    });
    if (!activity || activity.plan.year !== year) throw new NotFoundException();
    if (activity.source === PlanActivitySource.INVESTIGATION_ACTION) {
      throw new ConflictException(
        'La evidencia de esta actividad se administra desde la investigación.',
      );
    }
    const context = await this.standardContext.resolve(
      companyId,
      `${year}-01-01`,
      SharedComplianceDomain.ANNUAL_PLAN,
    );
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId: userId,
      validityYear: year,
      classification: 'activity_support',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: { type: EvidenceTargetType.ANNUAL_PLAN_ACTIVITY, id: activityId },
      standardCodes: context.standardCodes,
      file,
      withinTransaction: async (manager) => {
        const plans = manager.getRepository(AnnualPlan);
        const plan = await plans.findOneOrFail({
          where: { id: activity.planId },
          lock: { mode: 'pessimistic_write' },
        });
        this.openRevision(plan, userId);
        await plans.save(plan);
      },
    });
    return this.getOverview(companyId, userId, year);
  }

  async downloadEvidence(
    companyId: string,
    actorId: string,
    evidenceId: string,
  ) {
    return this.evidenceService.downloadVersion(companyId, actorId, evidenceId);
  }

  async accept(companyId: string, userId: string, year: number) {
    const plan = await this.requirePlan(companyId, year, true);
    const representative = await this.representativeRepository.findOne({
      where: { companyId },
      relations: { user: true },
    });
    if (
      !representative ||
      !representative.user.isActive ||
      representative.userId !== userId
    ) {
      throw new ForbiddenException();
    }
    if (plan.activities.length === 0) {
      throw new ValidationException([
        {
          field: 'activities',
          message: 'Agrega al menos una actividad antes de aceptar el plan.',
        },
      ]);
    }
    const company = await this.companyRepository.findOneByOrFail({
      id: companyId,
    });
    const snapshot = {
      company: { name: company.name, nit: company.nit },
      plan: {
        year: plan.year,
        version: plan.currentVersion,
        general_objective: plan.generalObjective,
        general_goal: plan.generalGoal,
      },
      representative: {
        full_name:
          `${representative.user.firstName} ${representative.user.lastName}`.trim(),
        document_number: representative.documentNumber,
        job_title: representative.jobTitle,
      },
      activities: plan.activities.map((activity) => ({
        title: activity.title,
        objective: activity.objective,
        goal: activity.goal,
        responsible_name: activity.responsibleName,
        resources: activity.resources,
        start_date: activity.startDate,
        due_date: activity.dueDate,
        status: activity.status,
        evidence: activity.evidence
          .filter((item) => item.isCurrent)
          .map((item) => ({
            original_name: item.originalName,
            version: item.version,
            uploaded_at: item.uploadedAt,
          })),
      })),
    };
    const snapshotHash = this.snapshotService.hash(snapshot);
    await this.dataSource.transaction(async (manager) => {
      const plans = manager.getRepository(AnnualPlan);
      const current = await plans.findOneOrFail({
        where: { id: plan.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (current.status === AnnualPlanStatus.ACCEPTED) return;
      await manager.getRepository(AnnualPlanAcceptance).save(
        manager.getRepository(AnnualPlanAcceptance).create({
          id: randomUUID(),
          companyId,
          planId: plan.id,
          version: current.currentVersion,
          representativeId: representative.id,
          acceptedBy: userId,
          acceptedAt: new Date(),
          declarationVersion: ANNUAL_PLAN_DECLARATION_VERSION,
          declarationText: ANNUAL_PLAN_DECLARATION_TEXT,
          snapshot,
          snapshotHash,
        }),
      );
      current.status = AnnualPlanStatus.ACCEPTED;
      current.updatedBy = userId;
      await plans.save(current);
    });
    return this.getOverview(companyId, userId, year);
  }

  private async requirePlan(companyId: string, year: number, detailed = false) {
    this.validateYear(year);
    const plan = await this.planRepository.findOne({
      where: { companyId, year },
      relations: detailed ? { activities: true } : undefined,
    });
    if (!plan)
      throw new NotFoundException([
        { field: 'plan', message: 'Primero configura el plan anual.' },
      ]);
    if (detailed) await this.attachEvidence(companyId, plan.activities);
    return plan;
  }

  private openRevision(plan: AnnualPlan, userId: string): void {
    if (plan.status === AnnualPlanStatus.ACCEPTED) {
      plan.currentVersion += 1;
      plan.status = AnnualPlanStatus.DRAFT;
    }
    plan.updatedBy = userId;
  }

  private validateYear(year: number): number {
    const currentYear = new Date().getFullYear();
    if (!Number.isInteger(year) || year < 2000 || year > currentYear + 1) {
      throw new ValidationException([
        {
          field: 'year',
          message: 'Selecciona un año válido hasta el siguiente año.',
        },
      ]);
    }
    return year;
  }

  private validateActivityDates(
    year: number,
    startDate: string,
    dueDate: string,
  ): void {
    if (
      startDate > dueDate ||
      !startDate.startsWith(`${year}-`) ||
      !dueDate.startsWith(`${year}-`)
    ) {
      throw new ValidationException([
        {
          field: 'due_date',
          message:
            'Las fechas deben estar ordenadas y pertenecer al año del plan.',
        },
      ]);
    }
  }

  private async validateResponsible(
    companyId: string,
    employeeId?: string,
  ): Promise<void> {
    if (!employeeId) return;
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
      relations: { workCenter: true },
    });
    if (!employee || employee.workCenter.companyId !== companyId) {
      throw new ValidationException([
        {
          field: 'responsible_employee_id',
          message: 'El responsable no pertenece a la empresa.',
        },
      ]);
    }
  }

  private trainingSuggestion(training: SstTraining) {
    const date = training.scheduledAt.toISOString().slice(0, 10);
    return {
      source: PlanActivitySource.TRAINING,
      source_id: training.id,
      title: `Ejecutar capacitación: ${training.title}`,
      objective: training.objective,
      reason: 'Capacitación programada en el módulo SST.',
      suggested_due_date: date,
    };
  }

  private controlMeasureSuggestion(measure: ControlMeasure) {
    return {
      source: PlanActivitySource.CONTROL_MEASURE,
      source_id: measure.id,
      title: `Ejecutar medida: ${measure.riskAssessment.hazard.name}`,
      objective: measure.description,
      reason: `Medida ${this.hierarchyLabel(measure.hierarchyLevel)} definida para un riesgo de la matriz.`,
      suggested_due_date: measure.dueDate,
    };
  }

  private investigationActionSuggestion(action: InvestigationAction) {
    return {
      source: PlanActivitySource.INVESTIGATION_ACTION,
      source_id: action.id,
      title: 'Ejecutar medida de investigación',
      objective: action.description,
      reason: 'Medida correctiva pendiente de programación en el plan anual.',
      suggested_due_date: action.dueOn,
    };
  }

  private async requireTrainingSuggestion(
    companyId: string,
    year: number,
    id: string,
  ) {
    const training = await this.trainingRepository.findOne({
      where: { id, companyId },
    });
    if (!training || training.scheduledAt.getUTCFullYear() !== year)
      throw new NotFoundException();
    const date = training.scheduledAt.toISOString().slice(0, 10);
    return {
      title: `Ejecutar capacitación: ${training.title}`,
      objective: training.objective,
      goal: 'Registrar la asistencia de las personas convocadas.',
      responsibleName: training.facilitator,
      resources: 'Tiempo del facilitador y material de capacitación.',
      startDate: date,
      dueDate: date,
      status:
        training.status === TrainingStatus.COMPLETED
          ? PlanActivityStatus.COMPLETED
          : PlanActivityStatus.PLANNED,
      completionDate: training.completedAt?.toISOString().slice(0, 10) ?? null,
    };
  }

  private async requireRiskSuggestion(
    companyId: string,
    year: number,
    id: string,
  ) {
    const risk = await this.riskRepository.findOne({
      where: {
        id,
        companyId,
        interventionLevel: In([InterventionLevel.I, InterventionLevel.II]),
      },
      relations: { hazard: true, responsible: true },
    });
    if (!risk) throw new NotFoundException();
    return {
      title: `Implementar medida para ${risk.hazard.name}`,
      objective: `Reducir la exposición al peligro ${risk.hazard.name} en ${risk.processName}.`,
      goal: 'Definir, ejecutar y documentar al menos una medida de prevención o control.',
      responsibleName:
        `${risk.responsible.firstName} ${risk.responsible.lastName}`.trim(),
      resources: 'Recursos técnicos, humanos y financieros por definir.',
      startDate: `${year}-01-01`,
      dueDate: `${year}-12-31`,
      status: PlanActivityStatus.PLANNED,
      completionDate: null,
    };
  }

  private async requireControlMeasureSuggestion(
    companyId: string,
    year: number,
    id: string,
  ) {
    const measure = await this.controlMeasureRepository.findOne({
      where: { id, companyId },
      relations: {
        riskAssessment: { hazard: true },
        responsible: true,
      },
    });
    if (!measure || !measure.dueDate.startsWith(`${year}-`)) {
      throw new NotFoundException();
    }
    const responsibleName =
      measure.responsibleName ??
      (measure.responsible
        ? `${measure.responsible.firstName} ${measure.responsible.lastName}`.trim()
        : 'Por asignar');
    return {
      title: `Ejecutar medida: ${measure.riskAssessment.hazard.name}`,
      objective: measure.description,
      goal: 'Ejecutar la medida y conservar su evidencia de implementación.',
      responsibleName,
      resources: `Recursos para medida de ${this.hierarchyLabel(measure.hierarchyLevel)}.`,
      startDate: `${year}-01-01`,
      dueDate: measure.dueDate,
      status:
        measure.status === ControlStatus.COMPLETED
          ? PlanActivityStatus.COMPLETED
          : measure.status === ControlStatus.IN_PROGRESS
            ? PlanActivityStatus.IN_PROGRESS
            : PlanActivityStatus.PLANNED,
      completionDate: measure.completionDate,
    };
  }

  private async requireInvestigationActionSuggestion(
    companyId: string,
    year: number,
    id: string,
  ) {
    const action = await this.investigationActionRepository.findOne({
      where: {
        id,
        dueOn: Between(`${year}-01-01`, `${year}-12-31`),
        investigation: { companyId, status: InvestigationStatus.CLOSED },
      },
    });
    if (!action) throw new NotFoundException();
    return {
      title: 'Ejecutar medida de investigación',
      objective: action.description,
      goal: 'Ejecutar la medida y documentar su eficacia.',
      responsibleName: action.responsibleName,
      resources:
        'Recursos técnicos, humanos y financieros definidos para la medida.',
      startDate: `${year}-01-01`,
      dueDate: action.dueOn,
      status:
        action.status === InvestigationActionStatus.COMPLETED
          ? PlanActivityStatus.COMPLETED
          : action.status === InvestigationActionStatus.IN_PROGRESS
            ? PlanActivityStatus.IN_PROGRESS
            : PlanActivityStatus.PLANNED,
      completionDate: action.completedOn,
    };
  }

  private hierarchyLabel(value: ControlMeasure['hierarchyLevel']): string {
    return {
      elimination: 'eliminación',
      substitution: 'sustitución',
      engineering: 'control de ingeniería',
      administrative: 'control administrativo',
      ppe: 'elementos de protección personal',
    }[value];
  }

  private toPlanView(plan: AnnualPlan, overdueIds: string[]) {
    const overdue = new Set(overdueIds);
    return {
      id: plan.id,
      year: plan.year,
      general_objective: plan.generalObjective,
      general_goal: plan.generalGoal,
      current_version: plan.currentVersion,
      status: plan.status,
      activities: plan.activities
        .slice()
        .sort((left, right) => left.dueDate.localeCompare(right.dueDate))
        .map((activity) => {
          const evidence = activity.evidence
            .filter((item) => item.isCurrent)
            .sort((left, right) => right.version - left.version)[0];
          return {
            id: activity.id,
            title: activity.title,
            objective: activity.objective,
            goal: activity.goal,
            responsible_employee_id: activity.responsibleEmployeeId,
            responsible_name: activity.responsibleName,
            resources: activity.resources,
            start_date: activity.startDate,
            due_date: activity.dueDate,
            status: activity.status,
            completion_date: activity.completionDate,
            source: activity.source,
            source_id: activity.sourceId,
            is_overdue: overdue.has(activity.id),
            evidence: evidence
              ? {
                  id: evidence.id,
                  original_name: evidence.originalName,
                  mime_type: evidence.mimeType,
                  size_bytes: evidence.sizeBytes,
                  version: evidence.version,
                  uploaded_at: evidence.uploadedAt,
                }
              : null,
          };
        }),
    };
  }

  private async attachEvidence(
    companyId: string,
    activities: AnnualPlanActivity[],
  ): Promise<void> {
    const evidence = await this.evidenceService.listDomainEvidence(
      companyId,
      EvidenceTargetType.ANNUAL_PLAN_ACTIVITY,
      activities.map((activity) => activity.id),
    );
    for (const activity of activities) {
      activity.evidence = evidence.filter(
        (item) => item.targetId === activity.id,
      );
    }
  }
}
