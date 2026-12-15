import { ConflictException } from '@common/exceptions/conflict.exception';
import { ForbiddenException } from '@common/exceptions/forbidden.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceFile,
  EvidenceSensitivity,
  EvidenceTargetType,
  EvidenceVersionView,
} from '@modules/evidence/types/evidence.types';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkerType } from '@modules/organization-structure/employees/employee-affiliation';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, In, Repository } from 'typeorm';
import { dateInColombia } from '../cycles/services/compliance-cycle-policy';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { LegalRepresentative } from '../legal-representative/entities/legal-representative.entity';
import {
  CreateEmergencyPlanDisseminationDto,
  CreateEmergencyPlanReviewDto,
  EmergencyPlanComponentDto,
  EmergencyPlanCoverageDto,
  UpsertEmergencyPlanDto,
} from './emergency-plan.dto';
import { EmergencyPlanDissemination } from './entities/emergency-plan-dissemination.entity';
import { EmergencyPlanReview } from './entities/emergency-plan-review.entity';
import { EmergencyPlanVersion } from './entities/emergency-plan-version.entity';
import {
  EmergencyPlanAttendeeSnapshot,
  EmergencyPlanComponentState,
  EmergencyPlanComponentSnapshot,
  EmergencyPlanCoverageSnapshot,
  EmergencyPlanDisseminationCoverageSnapshot,
  EmergencyPlanStatus,
} from './emergency-plan.types';
import {
  EMERGENCY_PLAN_COMPONENTS,
  evaluateEmergencyPlanWorkflow,
  validateComponentReview,
  validateDisseminationCoverage,
  validatePublicationReadiness,
} from './services/emergency-plan-policy';

export type UploadedEmergencyPlanFile = EvidenceFile;

@Injectable()
export class EmergencyPlanService {
  constructor(
    @InjectRepository(EmergencyPlanVersion)
    private readonly planRepository: Repository<EmergencyPlanVersion>,
    @InjectRepository(EmergencyPlanDissemination)
    private readonly disseminationRepository: Repository<EmergencyPlanDissemination>,
    @InjectRepository(EmergencyPlanReview)
    private readonly reviewRepository: Repository<EmergencyPlanReview>,
    @InjectRepository(WorkCenter)
    private readonly centerRepository: Repository<WorkCenter>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(LegalRepresentative)
    private readonly representativeRepository: Repository<LegalRepresentative>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async overview(companyId: string, userId: string, year: number) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const [plans, centers, workers, representative] = await Promise.all([
      this.planRepository.find({
        where: { companyId, validityYear: year },
        order: { versionNumber: 'DESC' },
      }),
      this.centerRepository.find({
        where: { companyId, isActive: true },
        order: { isMain: 'DESC', name: 'ASC' },
      }),
      this.employeeRepository.find({
        where: { workCenter: { companyId }, isActive: true },
        relations: { workCenter: true },
        order: { firstName: 'ASC', lastName: 'ASC' },
      }),
      this.representativeRepository.findOne({
        where: { companyId },
        relations: { user: true },
      }),
    ]);
    const planIds = plans.map(({ id }) => id);
    const [disseminations, reviews, planEvidence] = await Promise.all([
      planIds.length
        ? this.disseminationRepository.find({
            where: { companyId, planVersionId: In(planIds) },
            order: { occurredOn: 'DESC', createdAt: 'DESC' },
          })
        : [],
      planIds.length
        ? this.reviewRepository.find({
            where: { companyId, planVersionId: In(planIds) },
            order: { reviewedOn: 'DESC', createdAt: 'DESC' },
          })
        : [],
      this.evidenceService.listDomainEvidence(
        companyId,
        EvidenceTargetType.EMERGENCY_PLAN_VERSION,
        planIds,
      ),
    ]);
    const disseminationEvidence = await this.evidenceService.listDomainEvidence(
      companyId,
      EvidenceTargetType.EMERGENCY_PLAN_DISSEMINATION,
      disseminations.map(({ id }) => id),
    );
    const activePlan = this.selectActivePlan(plans);
    const activeDisseminations = this.disseminationsForPlan(
      activePlan,
      disseminations,
    );
    const pendingWorkers = this.pendingWorkersForPlan(
      activePlan,
      activeDisseminations,
      workers,
    );
    const coveredCenterIds = this.coveredCenterIds(activePlan);
    const planEvidenceByTarget = this.currentEvidenceByTarget(planEvidence);
    const supportByTarget = this.currentEvidenceByTarget(disseminationEvidence);

    return {
      year,
      workflow: this.workflowView(
        activePlan,
        activeDisseminations,
        pendingWorkers,
        plans.length,
        centers.length,
        coveredCenterIds,
      ),
      authority: this.authorityView(representative, userId),
      references: this.referencesView(centers, workers),
      active_plan_id: activePlan ? activePlan.id : null,
      plans: this.planViews(
        plans,
        disseminations,
        reviews,
        planEvidenceByTarget,
        supportByTarget,
      ),
      pending_workers: pendingWorkers.map((worker) =>
        this.pendingWorkerView(worker),
      ),
      uncovered_centers: this.uncoveredCenters(centers, coveredCenterIds),
    };
  }

  private selectActivePlan(
    plans: EmergencyPlanVersion[],
  ): EmergencyPlanVersion | null {
    const draft = plans.find(
      ({ status }) => status === EmergencyPlanStatus.DRAFT,
    );
    const published = plans.find(
      ({ status }) => status === EmergencyPlanStatus.PUBLISHED,
    );
    return draft ?? published ?? null;
  }

  private disseminationsForPlan(
    plan: EmergencyPlanVersion | null,
    disseminations: EmergencyPlanDissemination[],
  ): EmergencyPlanDissemination[] {
    if (!plan) return [];
    return disseminations.filter(
      ({ planVersionId }) => planVersionId === plan.id,
    );
  }

  private pendingWorkersForPlan(
    plan: EmergencyPlanVersion | null,
    disseminations: EmergencyPlanDissemination[],
    workers: Employee[],
  ): Employee[] {
    if (!plan || plan.status !== EmergencyPlanStatus.PUBLISHED) return [];
    const reachedIds = new Set(
      disseminations.flatMap(({ attendees }) =>
        attendees.map(({ employeeId }) => employeeId),
      ),
    );
    return workers.filter(({ id }) => !reachedIds.has(id));
  }

  private coveredCenterIds(plan: EmergencyPlanVersion | null): Set<string> {
    if (!plan) return new Set();
    return new Set(plan.coverage.map(({ workCenterId }) => workCenterId));
  }

  private workflowView(
    plan: EmergencyPlanVersion | null,
    disseminations: EmergencyPlanDissemination[],
    pendingWorkers: Employee[],
    versionCount: number,
    centerCount: number,
    coveredCenterIds: Set<string>,
  ) {
    const components = plan ? plan.components : [];
    const coverage = plan ? plan.coverage : [];
    return {
      next_action: evaluateEmergencyPlanWorkflow({
        hasPlan: Boolean(plan),
        hasDocument: Boolean(plan && plan.evidenceVersionId),
        reviewedComponentCount: components.length,
        coverageCount: coverage.length,
        isPublished: plan?.status === EmergencyPlanStatus.PUBLISHED,
        disseminationCount: disseminations.length,
        pendingPeopleCount: pendingWorkers.length,
      }),
      version_count: versionCount,
      missing_component_count: components.filter(
        ({ state }) => state === EmergencyPlanComponentState.MISSING,
      ).length,
      covered_center_count: coveredCenterIds.size,
      uncovered_center_count: centerCount - coveredCenterIds.size,
      dissemination_count: disseminations.length,
      pending_people_count: pendingWorkers.length,
    };
  }

  private authorityView(
    representative: LegalRepresentative | null,
    userId: string,
  ) {
    if (!representative) {
      return { can_publish: false, representative_name: null, role: null };
    }
    return {
      can_publish:
        representative.user.isActive && representative.userId === userId,
      representative_name:
        `${representative.user.firstName} ${representative.user.lastName}`.trim(),
      role: representative.jobTitle,
    };
  }

  private referencesView(centers: WorkCenter[], workers: Employee[]) {
    return {
      component_catalog: EMERGENCY_PLAN_COMPONENTS,
      work_centers: centers.map(({ id, name, isMain }) => ({
        id,
        name,
        is_main: isMain,
      })),
      workers: workers.map((worker) => ({
        id: worker.id,
        name: `${worker.firstName} ${worker.lastName}`.trim(),
        document_number: worker.documentNumber,
        worker_type: worker.workerType,
        work_center_id: worker.workCenterId,
        work_center_name: worker.workCenter.name,
      })),
    };
  }

  private planViews(
    plans: EmergencyPlanVersion[],
    disseminations: EmergencyPlanDissemination[],
    reviews: EmergencyPlanReview[],
    evidenceByTarget: Map<string, EvidenceVersionView>,
    supportByTarget: Map<string, EvidenceVersionView>,
  ) {
    return plans.map((plan) =>
      this.planView(
        plan,
        disseminations.filter(({ planVersionId }) => planVersionId === plan.id),
        reviews.filter(({ planVersionId }) => planVersionId === plan.id),
        evidenceByTarget.get(plan.id) ?? null,
        supportByTarget,
      ),
    );
  }

  private pendingWorkerView(worker: Employee) {
    return {
      id: worker.id,
      name: `${worker.firstName} ${worker.lastName}`.trim(),
      worker_type: worker.workerType,
      work_center_name: worker.workCenter.name,
    };
  }

  private uncoveredCenters(centers: WorkCenter[], coveredIds: Set<string>) {
    return centers
      .filter(({ id }) => !coveredIds.has(id))
      .map(({ id, name }) => ({ id, name }));
  }

  async upsertPlan(
    companyId: string,
    userId: string,
    year: number,
    planId: string,
    dto: UpsertEmergencyPlanDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    this.validateDates(dto);
    const [coverage, components] = await Promise.all([
      this.coverageSnapshot(companyId, dto.coverage),
      Promise.resolve(this.componentSnapshot(dto.components)),
    ]);
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(Company).findOneOrFail({
        where: { id: companyId },
        lock: { mode: 'pessimistic_write' },
      });
      const plans = manager.getRepository(EmergencyPlanVersion);
      const existing = await plans.findOne({
        where: { id: planId, companyId },
      });
      await this.rejectForeignPlanId(planId, existing);
      this.assertMutablePlan(existing);
      if (!existing) {
        const otherDraft = await plans.findOne({
          where: {
            companyId,
            validityYear: year,
            status: EmergencyPlanStatus.DRAFT,
          },
        });
        if (otherDraft) {
          throw new ConflictException(
            'Ya existe una versión en preparación para esta vigencia.',
          );
        }
      }
      const latest = existing
        ? null
        : await plans.findOne({
            where: { companyId },
            order: { versionNumber: 'DESC' },
          });
      await plans.save(
        plans.create({
          ...(existing ?? {
            id: planId,
            companyId,
            validityYear: year,
            versionNumber: (latest?.versionNumber ?? 0) + 1,
            status: EmergencyPlanStatus.DRAFT,
            documentId: null,
            evidenceVersionId: null,
            documentHash: null,
            publishedAt: null,
            publishedBy: null,
            approvalRoleSnapshot: null,
            createdBy: userId,
          }),
          title: dto.title.trim(),
          effectiveFrom: dto.effectiveFrom,
          validUntil: dto.validUntil || null,
          coverage,
          components,
          notes: this.clean(dto.notes),
          updatedBy: userId,
        }),
      );
    });
    return this.overview(companyId, userId, year);
  }

  async uploadPlanDocument(
    companyId: string,
    userId: string,
    year: number,
    planId: string,
    file: EvidenceFile,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const plan = await this.requireDraft(companyId, year, planId);
    await this.evidenceService.saveDomainEvidence({
      documentId: plan.documentId ?? undefined,
      companyId,
      actorId: userId,
      validityYear: year,
      classification: 'emergency_plan',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: {
        type: EvidenceTargetType.EMERGENCY_PLAN_VERSION,
        id: plan.id,
        contextKey: `version:${plan.versionNumber}`,
      },
      standardCodes: ['ART9-19'],
      documentMetadata: { plan_version: plan.versionNumber },
      withinTransaction: async (manager) => {
        const current = await manager
          .getRepository(EmergencyPlanVersion)
          .findOne({
            where: {
              id: plan.id,
              companyId,
              status: EmergencyPlanStatus.DRAFT,
            },
            lock: { mode: 'pessimistic_write' },
          });
        if (!current) throw new NotFoundException();
      },
      afterVersionSaved: async (manager, documentId, versionId) => {
        await manager.getRepository(EmergencyPlanVersion).update(
          { id: plan.id, companyId, status: EmergencyPlanStatus.DRAFT },
          {
            documentId,
            evidenceVersionId: versionId,
            updatedBy: userId,
          },
        );
      },
      file,
    });
    const evidence = await this.evidenceService.listDomainEvidence(
      companyId,
      EvidenceTargetType.EMERGENCY_PLAN_VERSION,
      [plan.id],
    );
    const current = evidence.find(({ isCurrent }) => isCurrent);
    if (current) {
      await this.planRepository.update(
        { id: plan.id, companyId, status: EmergencyPlanStatus.DRAFT },
        { documentHash: current.contentHash, updatedBy: userId },
      );
    }
    return this.overview(companyId, userId, year);
  }

  async publish(
    companyId: string,
    userId: string,
    year: number,
    planId: string,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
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
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(Company).findOneOrFail({
        where: { id: companyId },
        lock: { mode: 'pessimistic_write' },
      });
      const plans = manager.getRepository(EmergencyPlanVersion);
      const plan = await plans.findOne({
        where: { id: planId, companyId, validityYear: year },
        lock: { mode: 'pessimistic_write' },
      });
      if (!plan || plan.status !== EmergencyPlanStatus.DRAFT) {
        throw new NotFoundException();
      }
      const errors = validatePublicationReadiness({
        hasDocument: Boolean(plan.evidenceVersionId),
        componentCodes: plan.components.map(({ code }) => code),
        coverageCount: plan.coverage.length,
      });
      if (errors.length) throw new ValidationException(errors);
      await plans.update(
        { companyId, status: EmergencyPlanStatus.PUBLISHED },
        { status: EmergencyPlanStatus.SUPERSEDED, updatedBy: userId },
      );
      plan.status = EmergencyPlanStatus.PUBLISHED;
      plan.publishedAt = new Date();
      plan.publishedBy = userId;
      plan.approvalRoleSnapshot = representative.jobTitle;
      plan.updatedBy = userId;
      await plans.save(plan);
    });
    return this.overview(companyId, userId, year);
  }

  async createDissemination(
    companyId: string,
    userId: string,
    year: number,
    disseminationId: string,
    dto: CreateEmergencyPlanDisseminationDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const existing = await this.disseminationRepository.findOne({
      where: { id: disseminationId, companyId },
    });
    if (existing) return this.overview(companyId, userId, year);
    if (
      await this.disseminationRepository.exist({
        where: { id: disseminationId },
      })
    ) {
      throw new NotFoundException();
    }
    const plan = await this.planRepository.findOne({
      where: {
        id: dto.planVersionId,
        companyId,
        validityYear: year,
        status: EmergencyPlanStatus.PUBLISHED,
      },
    });
    if (!plan) throw new NotFoundException();
    this.validateDisseminationDate(dto.occurredOn, plan);
    const [centers, workers] = await Promise.all([
      this.resolveCenters(
        companyId,
        dto.coverage.map(({ workCenterId }) => workCenterId),
      ),
      this.resolveWorkers(
        companyId,
        dto.attendees.map(({ employeeId }) => employeeId),
      ),
    ]);
    const coverage = this.disseminationCoverageSnapshot(dto, centers, workers);
    const attendees = this.attendeeSnapshot(dto, workers, centers);
    const errors = validateDisseminationCoverage(
      coverage.map((item) => ({
        key: item.key,
        employeeTarget: item.employeeTarget,
        contractorTarget: item.contractorTarget,
      })),
      attendees.map((item) => ({
        coverageKey: item.coverageKey,
        workerType: item.workerType,
      })),
    );
    if (errors.length) throw new ValidationException(errors);
    await this.disseminationRepository.save(
      this.disseminationRepository.create({
        id: disseminationId,
        companyId,
        planVersionId: plan.id,
        occurredOn: dto.occurredOn,
        method: dto.method,
        responsibleName: dto.responsibleName.trim(),
        accessChannel: dto.accessChannel.trim(),
        coverage,
        attendees,
        notes: this.clean(dto.notes),
        createdBy: userId,
      }),
    );
    return this.overview(companyId, userId, year);
  }

  async uploadDisseminationSupport(
    companyId: string,
    userId: string,
    year: number,
    disseminationId: string,
    file: EvidenceFile,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const item = await this.disseminationRepository.findOne({
      where: { id: disseminationId, companyId },
      relations: { planVersion: true },
    });
    if (!item || item.planVersion.validityYear !== year)
      throw new NotFoundException();
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId: userId,
      validityYear: year,
      classification: 'emergency_plan_dissemination_support',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: {
        type: EvidenceTargetType.EMERGENCY_PLAN_DISSEMINATION,
        id: item.id,
        contextKey: `${item.planVersionId}:${item.occurredOn}`,
      },
      standardCodes: ['ART9-19'],
      file,
    });
    return this.overview(companyId, userId, year);
  }

  async createReview(
    companyId: string,
    userId: string,
    year: number,
    planId: string,
    dto: CreateEmergencyPlanReviewDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const plan = await this.planRepository.findOne({
      where: {
        id: planId,
        companyId,
        validityYear: year,
        status: EmergencyPlanStatus.PUBLISHED,
      },
    });
    if (!plan) throw new NotFoundException();
    const today = dateInColombia(new Date());
    if (dto.reviewedOn < plan.effectiveFrom || dto.reviewedOn > today) {
      throw new ValidationException([
        {
          field: 'reviewed_on',
          message: 'La revisión debe estar entre el inicio de vigencia y hoy.',
        },
      ]);
    }
    await this.reviewRepository.save(
      this.reviewRepository.create({
        id: randomUUID(),
        companyId,
        planVersionId: plan.id,
        reviewedOn: dto.reviewedOn,
        notes: dto.notes.trim(),
        createdBy: userId,
      }),
    );
    return this.overview(companyId, userId, year);
  }

  downloadEvidence(
    companyId: string,
    userId: string,
    evidenceId: string,
    targetType: EvidenceTargetType,
  ) {
    return this.evidenceService.downloadDomainVersion(
      companyId,
      userId,
      evidenceId,
      targetType,
    );
  }

  private planView(
    plan: EmergencyPlanVersion,
    disseminations: EmergencyPlanDissemination[],
    reviews: EmergencyPlanReview[],
    evidence: EvidenceVersionView | null,
    supportByTarget: Map<string, EvidenceVersionView>,
  ) {
    return {
      id: plan.id,
      version_number: plan.versionNumber,
      status: plan.status,
      title: plan.title,
      effective_from: plan.effectiveFrom,
      valid_until: plan.validUntil,
      coverage: plan.coverage.map((item) => this.coverageView(item)),
      components: plan.components.map((item) => ({
        code: item.code,
        title: item.title,
        state: item.state,
        document_reference: item.documentReference,
        support_reference: item.supportReference,
        notes: item.notes,
      })),
      notes: plan.notes,
      document: evidence ? this.evidenceView(evidence) : null,
      published_at: plan.publishedAt,
      approval_role: plan.approvalRoleSnapshot,
      reviews: reviews.map((review) => ({
        id: review.id,
        reviewed_on: review.reviewedOn,
        notes: review.notes,
      })),
      disseminations: disseminations.map((item) => ({
        id: item.id,
        occurred_on: item.occurredOn,
        method: item.method,
        responsible_name: item.responsibleName,
        access_channel: item.accessChannel,
        coverage: item.coverage.map((row) => ({
          key: row.key,
          work_center_id: row.workCenterId,
          work_center_name: row.workCenterName,
          shift_name: row.shiftName,
          employee_target: row.employeeTarget,
          employee_reached: row.employeeReached,
          contractor_target: row.contractorTarget,
          contractor_reached: row.contractorReached,
        })),
        attendee_count: item.attendees.length,
        notes: item.notes,
        support: this.optionalEvidenceView(supportByTarget.get(item.id)),
      })),
    };
  }

  private async coverageSnapshot(
    companyId: string,
    rows: EmergencyPlanCoverageDto[],
  ): Promise<EmergencyPlanCoverageSnapshot[]> {
    const centers = await this.resolveCenters(
      companyId,
      rows.map(({ workCenterId }) => workCenterId),
    );
    const byId = new Map(centers.map((center) => [center.id, center]));
    const keys = new Set<string>();
    return rows.map((row) => {
      const key = this.coverageKey(row.workCenterId, row.shiftName);
      if (keys.has(key)) {
        throw new ValidationException([
          {
            field: 'coverage',
            message: 'Cada centro y turno debe aparecer una sola vez.',
          },
        ]);
      }
      if (row.startsAt === row.endsAt) {
        throw new ValidationException([
          {
            field: 'coverage',
            message: 'El inicio y el fin del turno deben ser diferentes.',
          },
        ]);
      }
      keys.add(key);
      const center = byId.get(row.workCenterId)!;
      return {
        key,
        workCenterId: center.id,
        workCenterName: center.name,
        shiftName: row.shiftName.trim(),
        startsAt: row.startsAt,
        endsAt: row.endsAt,
      };
    });
  }

  private componentSnapshot(
    rows: EmergencyPlanComponentDto[],
  ): EmergencyPlanComponentSnapshot[] {
    const definitions = new Map(
      EMERGENCY_PLAN_COMPONENTS.map((item) => [item.code, item]),
    );
    const codes = new Set<number>();
    return rows.map((row) => {
      const definition = definitions.get(row.code);
      if (!definition || codes.has(row.code)) {
        throw new ValidationException([
          {
            field: 'components',
            message: 'Cada componente normativo debe aparecer una sola vez.',
          },
        ]);
      }
      const errors = validateComponentReview({
        state: row.state,
        documentReference: row.documentReference ?? null,
        supportReference: row.supportReference ?? null,
      });
      if (errors.length) {
        throw new ValidationException(
          errors.map((message) => ({
            field: `components.${row.code}`,
            message,
          })),
        );
      }
      codes.add(row.code);
      return {
        code: row.code,
        title: definition.title,
        state: row.state,
        documentReference: this.clean(row.documentReference),
        supportReference: this.clean(row.supportReference),
        notes: this.clean(row.notes),
      };
    });
  }

  private disseminationCoverageSnapshot(
    dto: CreateEmergencyPlanDisseminationDto,
    centers: WorkCenter[],
    workers: Employee[],
  ): EmergencyPlanDisseminationCoverageSnapshot[] {
    const byId = new Map(centers.map((center) => [center.id, center]));
    const assignments = new Map(
      dto.attendees.map((item) => [item.employeeId, item.coverageKey]),
    );
    const keys = new Set<string>();
    return dto.coverage.map((row) => {
      if (
        keys.has(row.key) ||
        row.employeeTarget + row.contractorTarget === 0
      ) {
        throw new ValidationException([
          {
            field: 'coverage',
            message: keys.has(row.key)
              ? 'Cada cobertura de divulgación debe tener una clave única.'
              : 'La población objetivo del centro y turno debe ser mayor que cero.',
          },
        ]);
      }
      keys.add(row.key);
      const center = byId.get(row.workCenterId)!;
      const reached = workers.filter(
        (worker) => assignments.get(worker.id) === row.key,
      );
      return {
        key: row.key,
        workCenterId: center.id,
        workCenterName: center.name,
        shiftName: row.shiftName.trim(),
        employeeTarget: row.employeeTarget,
        employeeReached: reached.filter(
          ({ workerType }) => workerType === WorkerType.EMPLOYEE,
        ).length,
        contractorTarget: row.contractorTarget,
        contractorReached: reached.filter(
          ({ workerType }) => workerType === WorkerType.CONTRACTOR,
        ).length,
      };
    });
  }

  private attendeeSnapshot(
    dto: CreateEmergencyPlanDisseminationDto,
    workers: Employee[],
    centers: WorkCenter[],
  ): EmergencyPlanAttendeeSnapshot[] {
    if (
      new Set(dto.attendees.map(({ employeeId }) => employeeId)).size !==
      dto.attendees.length
    ) {
      throw new ValidationException([
        {
          field: 'attendees',
          message: 'Cada persona puede registrarse una sola vez.',
        },
      ]);
    }
    const coverage = new Map(dto.coverage.map((row) => [row.key, row]));
    const assignment = new Map(
      dto.attendees.map((row) => [row.employeeId, row.coverageKey]),
    );
    const centerNames = new Map(
      centers.map((center) => [center.id, center.name]),
    );
    return workers.map((worker) => {
      const coverageKey = assignment.get(worker.id)!;
      const row = coverage.get(coverageKey);
      if (!row || row.workCenterId !== worker.workCenterId) {
        throw new ValidationException([
          {
            field: 'attendees',
            message:
              'Cada asistente debe corresponder al centro y turno seleccionados.',
          },
        ]);
      }
      return {
        employeeId: worker.id,
        name: `${worker.firstName} ${worker.lastName}`.trim(),
        documentNumber: worker.documentNumber,
        workerType:
          worker.workerType === WorkerType.EMPLOYEE ? 'employee' : 'contractor',
        workCenterId: worker.workCenterId,
        workCenterName: centerNames.get(worker.workCenterId)!,
        coverageKey,
      };
    });
  }

  private async resolveCenters(companyId: string, ids: string[]) {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) return [];
    const centers = await this.centerRepository.find({
      where: { id: In(uniqueIds), companyId, isActive: true },
    });
    if (centers.length !== uniqueIds.length) {
      throw new ValidationException([
        {
          field: 'coverage',
          message: 'Selecciona centros de trabajo activos de la empresa.',
        },
      ]);
    }
    return centers;
  }

  private async resolveWorkers(companyId: string, ids: string[]) {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) {
      throw new ValidationException([
        {
          field: 'attendees',
          message: 'Cada persona puede registrarse una sola vez.',
        },
      ]);
    }
    if (uniqueIds.length === 0) return [];
    const workers = await this.employeeRepository.find({
      where: { id: In(uniqueIds), workCenter: { companyId }, isActive: true },
      relations: { workCenter: true },
    });
    if (workers.length !== uniqueIds.length) {
      throw new ValidationException([
        {
          field: 'attendees',
          message: 'Selecciona personas activas de la empresa.',
        },
      ]);
    }
    return workers;
  }

  private validateDates(dto: UpsertEmergencyPlanDto) {
    if (dto.validUntil && dto.validUntil < dto.effectiveFrom) {
      throw new ValidationException([
        {
          field: 'valid_until',
          message: 'El fin de vigencia no puede ser anterior al inicio.',
        },
      ]);
    }
  }

  private validateDisseminationDate(date: string, plan: EmergencyPlanVersion) {
    const today = dateInColombia(new Date());
    if (
      date > today ||
      date < plan.effectiveFrom ||
      (plan.validUntil && date > plan.validUntil)
    ) {
      throw new ValidationException([
        {
          field: 'occurred_on',
          message:
            'La divulgación debe estar dentro de la vigencia del plan y no ser futura.',
        },
      ]);
    }
  }

  private async requireDraft(companyId: string, year: number, planId: string) {
    const plan = await this.planRepository.findOne({
      where: {
        id: planId,
        companyId,
        validityYear: year,
        status: EmergencyPlanStatus.DRAFT,
      },
    });
    if (!plan) throw new NotFoundException();
    return plan;
  }

  private async rejectForeignPlanId(
    planId: string,
    existing: EmergencyPlanVersion | null,
  ) {
    if (
      !existing &&
      (await this.planRepository.exist({ where: { id: planId } }))
    ) {
      throw new NotFoundException();
    }
  }

  private assertMutablePlan(plan: EmergencyPlanVersion | null): void {
    if (!plan || plan.status === EmergencyPlanStatus.DRAFT) return;
    throw new ValidationException([
      {
        field: 'plan',
        message: 'La versión publicada ya no admite cambios.',
      },
    ]);
  }

  private currentEvidenceByTarget(items: EvidenceVersionView[]) {
    return new Map(
      items
        .filter(({ isCurrent }) => isCurrent)
        .map((item) => [item.targetId, item]),
    );
  }

  private evidenceView(item: EvidenceVersionView) {
    return {
      id: item.id,
      name: item.originalName,
      hash: item.contentHash,
      version: item.version,
      uploaded_at: item.uploadedAt,
    };
  }

  private optionalEvidenceView(item: EvidenceVersionView | undefined) {
    return item ? this.evidenceView(item) : null;
  }

  private coverageView(item: EmergencyPlanCoverageSnapshot) {
    return {
      key: item.key,
      work_center_id: item.workCenterId,
      work_center_name: item.workCenterName,
      shift_name: item.shiftName,
      starts_at: item.startsAt,
      ends_at: item.endsAt,
    };
  }

  private coverageKey(workCenterId: string, shiftName: string) {
    return `${workCenterId}:${shiftName.trim().toLocaleLowerCase('es-CO')}`;
  }

  private clean(value: string | null | undefined) {
    return value?.trim() || null;
  }

  private validateYear(year: number) {
    const current = Number(dateInColombia(new Date()).slice(0, 4));
    if (!Number.isInteger(year) || year < 2020 || year > current + 1) {
      throw new ValidationException([
        { field: 'year', message: 'Selecciona una vigencia válida.' },
      ]);
    }
  }

  private async requireArticleNine(companyId: string, year: number) {
    const article = await this.standardContext.resolveApplicableArticle(
      companyId,
      `${year}-01-01`,
    );
    if (article !== 9) {
      throw new ValidationException([
        {
          field: 'year',
          message: 'El plan de este módulo corresponde al Artículo 9.',
        },
      ]);
    }
  }
}
