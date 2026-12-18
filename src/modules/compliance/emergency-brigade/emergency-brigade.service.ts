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
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { EmergencyPlanVersion } from '../emergency-plan/entities/emergency-plan-version.entity';
import { EmergencyPlanStatus } from '../emergency-plan/emergency-plan.types';
import { LegalRepresentative } from '../legal-representative/entities/legal-representative.entity';
import { ManagementReviewAuthority } from '../management-review/entities/management-review-authority.entity';
import {
  BrigadeCoverageRequirementDto,
  BrigadeMemberDto,
  BrigadeOperationalRequirementDto,
  UpsertEmergencyBrigadeDto,
} from './emergency-brigade.dto';
import { EmergencyBrigadeReadinessService } from './emergency-brigade-readiness.service';
import type { AssignmentView } from './emergency-brigade-readiness.service';
import {
  BrigadeCapability,
  BrigadeCoverageRequirementSnapshot,
  BrigadeMemberSnapshot,
  BrigadeMemberStatus,
  EmergencyBrigadeNextAction,
  EmergencyBrigadeStatus,
} from './emergency-brigade.types';
import { EmergencyBrigadeVersion } from './entities/emergency-brigade-version.entity';
import {
  evaluateBrigadeCoverage,
  evaluateBrigadeWorkflow,
  validateBrigadeFormalization,
} from './services/emergency-brigade-policy';

export type UploadedEmergencyBrigadeFile = EvidenceFile;

interface BrigadeAuthority {
  name: string;
  role: string;
  type: 'legal_representative' | 'delegated';
}

interface PersistBrigadeVersionInput {
  companyId: string;
  userId: string;
  year: number;
  versionId: string;
  planVersionId: string;
  title: string;
  coverageRequirements: BrigadeCoverageRequirementSnapshot[];
  members: BrigadeMemberSnapshot[];
  notes: string | null;
}

const CAPABILITY_LABELS: Record<
  Exclude<BrigadeCapability, BrigadeCapability.OTHER>,
  string
> = {
  [BrigadeCapability.FIRST_AID]: 'Primeros auxilios',
  [BrigadeCapability.EVACUATION]: 'Evacuación',
  [BrigadeCapability.FIRE_CONTROL]: 'Control de incendios',
};

@Injectable()
export class EmergencyBrigadeService {
  constructor(
    @InjectRepository(EmergencyBrigadeVersion)
    private readonly versionRepository: Repository<EmergencyBrigadeVersion>,
    @InjectRepository(EmergencyPlanVersion)
    private readonly planRepository: Repository<EmergencyPlanVersion>,
    @InjectRepository(WorkCenter)
    private readonly centerRepository: Repository<WorkCenter>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(LegalRepresentative)
    private readonly representativeRepository: Repository<LegalRepresentative>,
    @InjectRepository(ManagementReviewAuthority)
    private readonly authorityRepository: Repository<ManagementReviewAuthority>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
    private readonly readinessService: EmergencyBrigadeReadinessService,
  ) {}

  async overview(companyId: string, userId: string, year: number) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const [versions, plans, centers, employees, representative, delegates] =
      await Promise.all([
        this.versionRepository.find({
          where: { companyId, validityYear: year },
          order: { versionNumber: 'DESC' },
        }),
        this.planRepository.find({
          where: {
            companyId,
            validityYear: year,
            status: In([
              EmergencyPlanStatus.PUBLISHED,
              EmergencyPlanStatus.SUPERSEDED,
            ]),
          },
          order: { versionNumber: 'DESC' },
        }),
        this.centerRepository.find({
          where: { companyId, isActive: true },
          order: { isMain: 'DESC', name: 'ASC' },
        }),
        this.employeeRepository.find({
          where: { workCenter: { companyId } },
          relations: { workCenter: true },
          order: { firstName: 'ASC', lastName: 'ASC' },
        }),
        this.representativeRepository.findOne({
          where: { companyId },
          relations: { user: true },
        }),
        this.authorityRepository.find({
          where: { companyId },
          relations: { user: true },
          order: { validUntil: 'DESC' },
        }),
      ]);
    const today = new Date().toISOString().slice(0, 10);
    const [evidence, readiness, readinessReferences] = await Promise.all([
      this.evidenceService.listDomainEvidence(
        companyId,
        EvidenceTargetType.EMERGENCY_BRIGADE_VERSION,
        versions.map(({ id }) => id),
      ),
      this.readinessService.evaluate(this.selectActiveVersion(versions), today),
      this.readinessService.references(companyId, today),
    ]);
    const evidenceByTarget = this.currentEvidenceByTarget(evidence);
    const activeVersion = this.selectActiveVersion(versions);
    const currentPlan = plans.find(
      ({ status }) => status === EmergencyPlanStatus.PUBLISHED,
    );
    const coverage = activeVersion
      ? evaluateBrigadeCoverage(
          activeVersion.coverageRequirements,
          activeVersion.members,
          readiness.operationalAssignmentKeys,
        )
      : [];
    const workflow = this.workflowView(
      versions.length,
      currentPlan,
      activeVersion,
      coverage,
    );

    return {
      year,
      active_version_id: activeVersion?.id ?? null,
      workflow,
      authority: this.authorityView(userId, representative, delegates),
      references: {
        capabilities: Object.values(BrigadeCapability).map((value) => ({
          value,
          label:
            value === BrigadeCapability.OTHER
              ? 'Otra capacidad'
              : CAPABILITY_LABELS[value],
        })),
        plans: plans.map((plan) => ({
          id: plan.id,
          version_number: plan.versionNumber,
          title: plan.title,
          status: plan.status,
          is_current: plan.status === EmergencyPlanStatus.PUBLISHED,
        })),
        work_centers: centers.map(({ id, name, isMain }) => ({
          id,
          name,
          is_main: isMain,
        })),
        workers: employees.map((employee) => ({
          id: employee.id,
          name: this.employeeName(employee),
          document_number: employee.documentNumber,
          work_center_id: employee.workCenterId,
          work_center_name: employee.workCenter.name,
          is_active: employee.isActive,
        })),
        ...readinessReferences,
      },
      readiness_profile: readiness.profile,
      coverage_gaps: coverage.map((gap) => ({
        requirement_key: gap.requirementKey,
        required_count: gap.requiredCount,
        assigned_count: gap.assignedCount,
        operational_count: gap.operationalCount,
        assigned_gap: gap.assignedGap,
        operational_gap: gap.operationalGap,
      })),
      versions: versions.map((version) =>
        this.versionView(
          version,
          evidenceByTarget.get(version.id),
          version.id === activeVersion?.id
            ? readiness.assignments
            : new Map<string, AssignmentView[]>(),
        ),
      ),
    };
  }

  async upsertReadiness(
    companyId: string,
    userId: string,
    year: number,
    versionId: string,
    requirements: BrigadeOperationalRequirementDto[],
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const version = await this.versionRepository.findOne({
      where: { id: versionId, companyId, validityYear: year },
    });
    if (!version) throw new NotFoundException();
    await this.readinessService.upsert(
      companyId,
      userId,
      version.id,
      requirements,
    );
    return this.overview(companyId, userId, year);
  }

  async upsertVersion(
    companyId: string,
    userId: string,
    year: number,
    versionId: string,
    dto: UpsertEmergencyBrigadeDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const plan = await this.requirePublishedPlan(
      companyId,
      year,
      dto.planVersionId,
    );
    const [coverageRequirements, members] = await Promise.all([
      this.coverageSnapshots(companyId, dto.coverageRequirements),
      this.memberSnapshots(companyId, dto.members, dto.coverageRequirements),
    ]);
    await this.dataSource.transaction((manager) =>
      this.persistVersion(manager, {
        companyId,
        userId,
        year,
        versionId,
        planVersionId: plan.id,
        title: dto.title.trim(),
        coverageRequirements,
        members,
        notes: this.clean(dto.notes),
      }),
    );
    return this.overview(companyId, userId, year);
  }

  async uploadDocument(
    companyId: string,
    userId: string,
    year: number,
    versionId: string,
    file: EvidenceFile,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const version = await this.requireDraft(companyId, year, versionId);
    await this.evidenceService.saveDomainEvidence({
      documentId: version.documentId ?? undefined,
      companyId,
      actorId: userId,
      validityYear: year,
      classification: 'emergency_brigade_formation',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: {
        type: EvidenceTargetType.EMERGENCY_BRIGADE_VERSION,
        id: version.id,
        contextKey: `version:${version.versionNumber}`,
      },
      standardCodes: ['ART9-20'],
      documentMetadata: { brigade_version: version.versionNumber },
      withinTransaction: async (manager) => {
        const current = await manager
          .getRepository(EmergencyBrigadeVersion)
          .findOne({
            where: {
              id: version.id,
              companyId,
              status: EmergencyBrigadeStatus.DRAFT,
            },
            lock: { mode: 'pessimistic_write' },
          });
        if (!current) throw new NotFoundException();
      },
      afterVersionSaved: async (manager, documentId, evidenceVersionId) => {
        await manager.getRepository(EmergencyBrigadeVersion).update(
          {
            id: version.id,
            companyId,
            status: EmergencyBrigadeStatus.DRAFT,
          },
          { documentId, evidenceVersionId, updatedBy: userId },
        );
      },
      file,
    });
    const evidence = await this.evidenceService.listDomainEvidence(
      companyId,
      EvidenceTargetType.EMERGENCY_BRIGADE_VERSION,
      [version.id],
    );
    const current = evidence.find(({ isCurrent }) => isCurrent);
    if (current) {
      await this.versionRepository.update(
        {
          id: version.id,
          companyId,
          status: EmergencyBrigadeStatus.DRAFT,
        },
        { documentHash: current.contentHash, updatedBy: userId },
      );
    }
    return this.overview(companyId, userId, year);
  }

  async formalize(
    companyId: string,
    userId: string,
    year: number,
    versionId: string,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const authority = await this.resolveAuthority(companyId, userId);
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(Company).findOneOrFail({
        where: { id: companyId },
        lock: { mode: 'pessimistic_write' },
      });
      const versions = manager.getRepository(EmergencyBrigadeVersion);
      const version = await versions.findOne({
        where: { id: versionId, companyId, validityYear: year },
        lock: { mode: 'pessimistic_write' },
      });
      if (!version) throw new NotFoundException();
      if (version.status === EmergencyBrigadeStatus.FORMALIZED) return;
      if (version.status !== EmergencyBrigadeStatus.DRAFT) {
        throw new NotFoundException();
      }
      const hasPublishedPlan = await manager
        .getRepository(EmergencyPlanVersion)
        .exist({
          where: {
            id: version.planVersionId,
            companyId,
            validityYear: year,
            status: EmergencyPlanStatus.PUBLISHED,
          },
        });
      const errors = validateBrigadeFormalization({
        hasPublishedPlan,
        hasDocument: Boolean(version.evidenceVersionId),
        requirementCount: version.coverageRequirements.length,
        activeMemberCount: version.members.filter(
          ({ status }) => status === BrigadeMemberStatus.ACTIVE,
        ).length,
      });
      if (errors.length) throw new ValidationException(errors);
      await versions.update(
        {
          companyId,
          validityYear: year,
          status: EmergencyBrigadeStatus.FORMALIZED,
        },
        { status: EmergencyBrigadeStatus.SUPERSEDED, updatedBy: userId },
      );
      version.status = EmergencyBrigadeStatus.FORMALIZED;
      version.formalizedAt = new Date();
      version.formalizedBy = userId;
      version.authorityType = authority.type;
      version.authorityRoleSnapshot = authority.role;
      version.authorityNameSnapshot = authority.name;
      version.updatedBy = userId;
      await versions.save(version);
    });
    return this.overview(companyId, userId, year);
  }

  downloadDocument(companyId: string, userId: string, evidenceId: string) {
    return this.evidenceService.downloadDomainVersion(
      companyId,
      userId,
      evidenceId,
      EvidenceTargetType.EMERGENCY_BRIGADE_VERSION,
    );
  }

  private workflowView(
    versionCount: number,
    currentPlan: EmergencyPlanVersion | undefined,
    activeVersion: EmergencyBrigadeVersion | null,
    coverage: ReturnType<typeof evaluateBrigadeCoverage>,
  ) {
    if (!activeVersion) {
      const nextAction = currentPlan
        ? EmergencyBrigadeNextAction.CREATE_VERSION
        : EmergencyBrigadeNextAction.PUBLISH_PLAN;
      return {
        next_action: nextAction,
        version_count: versionCount,
        requirement_count: 0,
        active_member_count: 0,
        assigned_gap_count: 0,
        operational_gap_count: 0,
        is_ready_to_review: false,
      };
    }
    const activeMemberCount = activeVersion.members.filter(
      ({ status }) => status === BrigadeMemberStatus.ACTIVE,
    ).length;
    const assignedGapCount = coverage.reduce(
      (total, item) => total + item.assignedGap,
      0,
    );
    const operationalGapCount = coverage.reduce(
      (total, item) => total + item.operationalGap,
      0,
    );
    const nextAction = currentPlan
      ? evaluateBrigadeWorkflow({
          hasVersion: true,
          requirementCount: activeVersion.coverageRequirements.length,
          activeMemberCount,
          hasDocument: Boolean(activeVersion.evidenceVersionId),
          isFormalized:
            activeVersion.status === EmergencyBrigadeStatus.FORMALIZED,
          operationalGapCount,
        })
      : EmergencyBrigadeNextAction.PUBLISH_PLAN;
    return {
      next_action: nextAction,
      version_count: versionCount,
      requirement_count: activeVersion.coverageRequirements.length,
      active_member_count: activeMemberCount,
      assigned_gap_count: assignedGapCount,
      operational_gap_count: operationalGapCount,
      is_ready_to_review:
        nextAction === EmergencyBrigadeNextAction.READY_TO_REVIEW,
    };
  }

  private async persistVersion(
    manager: EntityManager,
    input: PersistBrigadeVersionInput,
  ) {
    await manager.getRepository(Company).findOneOrFail({
      where: { id: input.companyId },
      lock: { mode: 'pessimistic_write' },
    });
    const versions = manager.getRepository(EmergencyBrigadeVersion);
    const existing = await this.editableVersion(versions, input);
    let base: EmergencyBrigadeVersion | Partial<EmergencyBrigadeVersion>;
    if (existing) {
      base = existing;
    } else {
      base = await this.newVersionBase(versions, input);
    }
    await versions.save(
      versions.create({
        ...base,
        planVersionId: input.planVersionId,
        title: input.title,
        coverageRequirements: input.coverageRequirements,
        members: input.members,
        notes: input.notes,
        updatedBy: input.userId,
      }),
    );
  }

  private async editableVersion(
    versions: Repository<EmergencyBrigadeVersion>,
    input: PersistBrigadeVersionInput,
  ) {
    const existing = await versions.findOne({
      where: {
        id: input.versionId,
        companyId: input.companyId,
        validityYear: input.year,
      },
    });
    if (existing) {
      if (existing.status !== EmergencyBrigadeStatus.DRAFT) {
        throw new ValidationException([
          {
            field: 'version',
            message: 'La versión formalizada ya no admite cambios.',
          },
        ]);
      }
      return existing;
    }
    if (await versions.exist({ where: { id: input.versionId } })) {
      throw new NotFoundException();
    }
    const openDraft = await versions.findOne({
      where: {
        companyId: input.companyId,
        validityYear: input.year,
        status: EmergencyBrigadeStatus.DRAFT,
      },
    });
    if (openDraft) {
      throw new ConflictException(
        'Ya existe una conformación en preparación para esta vigencia.',
      );
    }
    return null;
  }

  private async newVersionBase(
    versions: Repository<EmergencyBrigadeVersion>,
    input: PersistBrigadeVersionInput,
  ): Promise<Partial<EmergencyBrigadeVersion>> {
    const latest = await versions.findOne({
      where: { companyId: input.companyId },
      order: { versionNumber: 'DESC' },
    });
    return {
      id: input.versionId,
      companyId: input.companyId,
      validityYear: input.year,
      versionNumber: latest ? latest.versionNumber + 1 : 1,
      status: EmergencyBrigadeStatus.DRAFT,
      documentId: null,
      evidenceVersionId: null,
      documentHash: null,
      formalizedAt: null,
      formalizedBy: null,
      authorityType: null,
      authorityRoleSnapshot: null,
      authorityNameSnapshot: null,
      createdBy: input.userId,
    };
  }

  private selectActiveVersion(versions: EmergencyBrigadeVersion[]) {
    return (
      versions.find(({ status }) => status === EmergencyBrigadeStatus.DRAFT) ??
      versions.find(
        ({ status }) => status === EmergencyBrigadeStatus.FORMALIZED,
      ) ??
      null
    );
  }

  private versionView(
    version: EmergencyBrigadeVersion,
    evidence?: EvidenceVersionView,
    assignments = new Map<string, AssignmentView[]>(),
  ) {
    return {
      id: version.id,
      version_number: version.versionNumber,
      status: version.status,
      plan_version_id: version.planVersionId,
      title: version.title,
      coverage_requirements: version.coverageRequirements.map((item) => ({
        key: item.key,
        work_center_id: item.workCenterId,
        work_center_name: item.workCenterName,
        shift_name: item.shiftName,
        starts_at: item.startsAt,
        ends_at: item.endsAt,
        capability: item.capability,
        capability_label: item.capabilityLabel,
        required_count: item.requiredCount,
      })),
      members: version.members.map((member) => ({
        key: member.key,
        employee_id: member.employeeId,
        employee_name: member.employeeName,
        document_number: member.documentNumber,
        work_center_id: member.workCenterId,
        work_center_name: member.workCenterName,
        shift_name: member.shiftName,
        role_name: member.roleName,
        capabilities: member.capabilities,
        status: member.status,
        effective_from: member.effectiveFrom,
        effective_until: member.effectiveUntil,
        change_reason: member.changeReason,
        support_reference: member.supportReference,
        ...this.readinessService.memberView(member.key, assignments),
      })),
      notes: version.notes,
      document: evidence ? this.evidenceView(evidence) : null,
      formalized_at: version.formalizedAt,
      authority_type: version.authorityType,
      authority_role: version.authorityRoleSnapshot,
      authority_name: version.authorityNameSnapshot,
      created_at: version.createdAt,
      updated_at: version.updatedAt,
    };
  }

  private async coverageSnapshots(
    companyId: string,
    rows: BrigadeCoverageRequirementDto[],
  ): Promise<BrigadeCoverageRequirementSnapshot[]> {
    const centers = await this.resolveCenters(
      companyId,
      rows.map(({ workCenterId }) => workCenterId),
    );
    const byId = new Map(centers.map((center) => [center.id, center]));
    const snapshots = rows.map((row) => {
      const center = byId.get(row.workCenterId)!;
      const shiftName = row.shiftName.trim();
      const capabilityLabel = this.capabilityLabel(row);
      if (row.startsAt === row.endsAt) {
        throw new ValidationException([
          {
            field: 'coverage_requirements',
            message: 'La hora inicial y final del turno deben ser diferentes.',
          },
        ]);
      }
      return {
        key: this.requirementKey(
          center.id,
          shiftName,
          row.capability,
          capabilityLabel,
        ),
        workCenterId: center.id,
        workCenterName: center.name,
        shiftName,
        startsAt: row.startsAt,
        endsAt: row.endsAt,
        capability: row.capability,
        capabilityLabel,
        requiredCount: row.requiredCount,
      };
    });
    if (new Set(snapshots.map(({ key }) => key)).size !== snapshots.length) {
      throw new ValidationException([
        {
          field: 'coverage_requirements',
          message:
            'Cada combinación de centro, turno y capacidad debe ser única.',
        },
      ]);
    }
    return snapshots;
  }

  private async memberSnapshots(
    companyId: string,
    rows: BrigadeMemberDto[],
    requirementRows: BrigadeCoverageRequirementDto[],
  ): Promise<BrigadeMemberSnapshot[]> {
    const [employees, centers] = await Promise.all([
      this.resolveEmployees(
        companyId,
        rows.map(({ employeeId }) => employeeId),
      ),
      this.resolveCenters(
        companyId,
        rows.map(({ workCenterId }) => workCenterId),
      ),
    ]);
    const employeeById = new Map(employees.map((item) => [item.id, item]));
    const centerById = new Map(centers.map((item) => [item.id, item]));
    const allowedCapabilities = this.allowedCapabilities(requirementRows);
    const snapshots = rows.map((row) => {
      const employee = employeeById.get(row.employeeId)!;
      const center = centerById.get(row.workCenterId)!;
      const shiftName = this.requirementShiftName(
        center.id,
        row.shiftName,
        requirementRows,
      );
      const cellKey = this.cellKey(center.id, shiftName);
      const allowed = allowedCapabilities.get(cellKey) ?? new Set();
      if (row.capabilities.some((capability) => !allowed.has(capability))) {
        throw new ValidationException([
          {
            field: 'members',
            message:
              'Cada capacidad del integrante debe existir en la cobertura de su centro y turno.',
          },
        ]);
      }
      if (row.status !== BrigadeMemberStatus.RETIRED && !employee.isActive) {
        throw new ValidationException([
          {
            field: 'members',
            message: 'Solo una persona activa puede quedar designada o activa.',
          },
        ]);
      }
      if (row.effectiveUntil && row.effectiveUntil < row.effectiveFrom) {
        throw new ValidationException([
          {
            field: 'members',
            message: 'La fecha final no puede ser anterior a la fecha inicial.',
          },
        ]);
      }
      return {
        key: `${employee.id}:${cellKey}`,
        employeeId: employee.id,
        employeeName: this.employeeName(employee),
        documentNumber: employee.documentNumber,
        workCenterId: center.id,
        workCenterName: center.name,
        shiftName,
        roleName: row.roleName.trim(),
        capabilities: [...row.capabilities],
        status: row.status,
        effectiveFrom: row.effectiveFrom,
        effectiveUntil: row.effectiveUntil || null,
        changeReason: row.changeReason.trim(),
        supportReference: this.clean(row.supportReference),
      };
    });
    if (new Set(snapshots.map(({ key }) => key)).size !== snapshots.length) {
      throw new ValidationException([
        {
          field: 'members',
          message:
            'Una persona solo puede aparecer una vez por centro y turno.',
        },
      ]);
    }
    return snapshots;
  }

  private requirementShiftName(
    centerId: string,
    requestedShiftName: string,
    rows: BrigadeCoverageRequirementDto[],
  ) {
    const requestedCellKey = this.cellKey(centerId, requestedShiftName.trim());
    const requirement = rows.find(
      (row) =>
        row.workCenterId === centerId &&
        this.cellKey(centerId, row.shiftName.trim()) === requestedCellKey,
    );
    if (!requirement) {
      throw new ValidationException([
        {
          field: 'members',
          message:
            'Cada integrante debe pertenecer a un centro y turno definidos en la cobertura.',
        },
      ]);
    }
    return requirement.shiftName.trim();
  }

  private allowedCapabilities(rows: BrigadeCoverageRequirementDto[]) {
    const allowed = new Map<string, Set<BrigadeCapability>>();
    for (const row of rows) {
      const key = this.cellKey(row.workCenterId, row.shiftName.trim());
      const current = allowed.get(key) ?? new Set<BrigadeCapability>();
      current.add(row.capability);
      allowed.set(key, current);
    }
    return allowed;
  }

  private capabilityLabel(row: BrigadeCoverageRequirementDto) {
    if (row.capability !== BrigadeCapability.OTHER) {
      return CAPABILITY_LABELS[row.capability];
    }
    const label = row.capabilityLabel?.trim();
    if (!label) {
      throw new ValidationException([
        {
          field: 'capability_label',
          message: 'Escribe el nombre de la capacidad adicional.',
        },
      ]);
    }
    return label;
  }

  private async resolveCenters(companyId: string, ids: string[]) {
    const uniqueIds = [...new Set(ids)];
    if (!uniqueIds.length) return [];
    const centers = await this.centerRepository.find({
      where: { id: In(uniqueIds), companyId, isActive: true },
    });
    if (centers.length !== uniqueIds.length) {
      throw new ValidationException([
        {
          field: 'work_center_id',
          message: 'Selecciona centros de trabajo activos de la empresa.',
        },
      ]);
    }
    return centers;
  }

  private async resolveEmployees(companyId: string, ids: string[]) {
    const uniqueIds = [...new Set(ids)];
    if (!uniqueIds.length) return [];
    const employees = await this.employeeRepository.find({
      where: { id: In(uniqueIds), workCenter: { companyId } },
      relations: { workCenter: true },
    });
    if (employees.length !== uniqueIds.length) {
      throw new ValidationException([
        {
          field: 'employee_id',
          message: 'Selecciona personas de la empresa.',
        },
      ]);
    }
    return employees;
  }

  private async requirePublishedPlan(
    companyId: string,
    year: number,
    planVersionId: string,
  ) {
    const plan = await this.planRepository.findOne({
      where: {
        id: planVersionId,
        companyId,
        validityYear: year,
        status: EmergencyPlanStatus.PUBLISHED,
      },
    });
    if (!plan) {
      throw new ValidationException([
        {
          field: 'plan_version_id',
          message:
            'Vincula el plan de emergencias publicado para esta vigencia.',
        },
      ]);
    }
    return plan;
  }

  private async requireDraft(
    companyId: string,
    year: number,
    versionId: string,
  ) {
    const version = await this.versionRepository.findOne({
      where: {
        id: versionId,
        companyId,
        validityYear: year,
        status: EmergencyBrigadeStatus.DRAFT,
      },
    });
    if (!version) throw new NotFoundException();
    return version;
  }

  private async resolveAuthority(
    companyId: string,
    userId: string,
  ): Promise<BrigadeAuthority> {
    const representative = await this.representativeRepository.findOne({
      where: { companyId },
      relations: { user: true },
    });
    if (representative?.userId === userId && representative.user.isActive) {
      return {
        name: `${representative.user.firstName} ${representative.user.lastName}`.trim(),
        role: representative.jobTitle,
        type: 'legal_representative',
      };
    }
    const today = new Date().toISOString().slice(0, 10);
    const delegate = await this.authorityRepository
      .createQueryBuilder('authority')
      .innerJoinAndSelect('authority.user', 'user')
      .where('authority.company_id = :companyId', { companyId })
      .andWhere('authority.user_id = :userId', { userId })
      .andWhere('authority.valid_from <= :today', { today })
      .andWhere('authority.valid_until >= :today', { today })
      .andWhere('user.is_active = true')
      .orderBy('authority.valid_until', 'DESC')
      .getOne();
    if (!delegate) throw new ForbiddenException();
    return {
      name: `${delegate.user.firstName} ${delegate.user.lastName}`.trim(),
      role: delegate.roleTitle,
      type: 'delegated',
    };
  }

  private authorityView(
    userId: string,
    representative: LegalRepresentative | null,
    delegates: ManagementReviewAuthority[],
  ) {
    if (this.isCurrentRepresentative(userId, representative)) {
      return {
        can_formalize: true,
        name: this.userName(representative.user),
        role: representative.jobTitle,
        type: 'legal_representative',
      };
    }
    const delegate = this.activeDelegate(userId, delegates);
    if (delegate) {
      return {
        can_formalize: true,
        name: this.userName(delegate.user),
        role: delegate.roleTitle,
        type: 'delegated',
      };
    }
    return { can_formalize: false, name: null, role: null, type: null };
  }

  private isCurrentRepresentative(
    userId: string,
    representative: LegalRepresentative | null,
  ): representative is LegalRepresentative {
    return Boolean(
      representative &&
      representative.userId === userId &&
      representative.user.isActive,
    );
  }

  private activeDelegate(
    userId: string,
    delegates: ManagementReviewAuthority[],
  ) {
    const today = new Date().toISOString().slice(0, 10);
    return delegates.find(
      (item) =>
        item.userId === userId &&
        item.user.isActive &&
        item.validFrom <= today &&
        item.validUntil >= today,
    );
  }

  private userName(user: { firstName: string; lastName: string }) {
    return `${user.firstName} ${user.lastName}`.trim();
  }

  private requirementKey(
    centerId: string,
    shiftName: string,
    capability: BrigadeCapability,
    capabilityLabel: string,
  ) {
    const suffix =
      capability === BrigadeCapability.OTHER ? capabilityLabel : capability;
    return `${this.cellKey(centerId, shiftName)}:${this.normalizeKey(suffix)}`;
  }

  private cellKey(centerId: string, shiftName: string) {
    return `${centerId}:${this.normalizeKey(shiftName)}`;
  }

  private normalizeKey(value: string) {
    return value.trim().toLocaleLowerCase('es').replace(/\s+/g, '-');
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

  private employeeName(employee: Employee) {
    return `${employee.firstName} ${employee.lastName}`.trim();
  }

  private clean(value: string | null | undefined) {
    return value?.trim() || null;
  }

  private validateYear(year: number) {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new ValidationException([
        { field: 'year', message: 'Selecciona una vigencia válida.' },
      ]);
    }
  }

  private async requireArticleNine(companyId: string, year: number) {
    const article = await this.standardContext.resolveApplicableArticle(
      companyId,
      `${year}-12-31`,
    );
    if (article !== 9) throw new NotFoundException();
  }
}
