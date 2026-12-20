import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { EvidenceLink } from '@modules/evidence/entities/evidence-link.entity';
import { EvidenceVersion } from '@modules/evidence/entities/evidence-version.entity';
import { allowedEvidenceTargetTypes } from '@modules/evidence/services/evidence-access-policy';
import { summarizeEvidenceVigencies } from '@modules/evidence/services/evidence-vigency-policy';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { ApplicabilityService } from '@modules/organization-structure/companies/services/applicability.service';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, In, IsNull, Not, Repository } from 'typeorm';
import { ARTICLE_NINE_STANDARDS } from '../standards/article-nine-standards.catalog';
import { UpdateStandardAssessmentDto } from './dtos/update-standard-assessment.dto';
import { ComplianceApplicabilityVersion } from './entities/compliance-applicability-version.entity';
import { ComplianceCycle } from './entities/compliance-cycle.entity';
import { StandardAssessmentHistory } from './entities/standard-assessment-history.entity';
import { StandardAssessment } from './entities/standard-assessment.entity';
import { StandardResponsibilityHistory } from './entities/standard-responsibility-history.entity';
import {
  dateInColombia,
  hasApplicabilityChanged,
  normalizeAssessmentUpdate,
  resolveCycleWindow,
} from './services/compliance-cycle-policy';
import {
  ApplicabilitySnapshot,
  AssessmentUpdate,
  ComplianceCycleStatus,
  StandardPreparationStatus,
  StandardResponsibilityPersonSnapshot,
  StandardResponsibilityUpdate,
  SelectedEvidenceSnapshot,
  StandardSelfAssessmentStatus,
} from './types/compliance-cycle.types';

@Injectable()
export class ComplianceCycleService {
  constructor(
    @InjectRepository(Company)
    private readonly companyRepository: Repository<Company>,
    @InjectRepository(ComplianceCycle)
    private readonly cycleRepository: Repository<ComplianceCycle>,
    @InjectRepository(ComplianceApplicabilityVersion)
    private readonly applicabilityRepository: Repository<ComplianceApplicabilityVersion>,
    @InjectRepository(StandardAssessment)
    private readonly assessmentRepository: Repository<StandardAssessment>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(EvidenceVersion)
    private readonly evidenceVersionRepository: Repository<EvidenceVersion>,
    @InjectRepository(EvidenceLink)
    private readonly evidenceLinkRepository: Repository<EvidenceLink>,
    private readonly applicabilityService: ApplicabilityService,
    private readonly dataSource: DataSource,
  ) {}

  async synchronizeCurrent(
    companyId: string,
    userId: string,
    now = new Date(),
  ) {
    const company = await this.companyRepository.findOne({
      where: { id: companyId },
    });
    if (!company) throw new NotFoundException();

    const year = Number(dateInColombia(now).slice(0, 4));
    const applicability = this.applicabilityService.calculate(
      company.employeeCount,
      company.riskClass,
    );
    const snapshot: ApplicabilitySnapshot = {
      employeeCount: company.employeeCount,
      riskClass: company.riskClass,
      applicableArticle: applicability.article,
      applicableStandardCount: applicability.applicable_standard_count,
    };

    await this.dataSource.transaction(async (manager) => {
      const cycles = manager.getRepository(ComplianceCycle);
      const versions = manager.getRepository(ComplianceApplicabilityVersion);
      const assessments = manager.getRepository(StandardAssessment);

      let cycle = await cycles.findOne({
        where: { companyId, year },
        lock: { mode: 'pessimistic_write' },
      });

      if (!cycle) {
        const window = resolveCycleWindow(year, company.createdAt);
        cycle = await cycles.save(
          cycles.create({
            id: randomUUID(),
            companyId,
            year,
            ...window,
            status: ComplianceCycleStatus.ACTIVE,
          }),
        );
      }

      const currentVersion = await versions.findOne({
        where: { cycleId: cycle.id, effectiveTo: IsNull() },
        order: { version: 'DESC' },
        lock: { mode: 'pessimistic_write' },
      });

      if (
        !currentVersion ||
        hasApplicabilityChanged(this.snapshotOf(currentVersion), snapshot)
      ) {
        if (currentVersion) {
          currentVersion.effectiveTo = now;
          await versions.save(currentVersion);
        }

        await versions.save(
          versions.create({
            id: randomUUID(),
            cycleId: cycle.id,
            companyId,
            version: (currentVersion?.version ?? 0) + 1,
            ...snapshot,
            effectiveFrom: now,
            effectiveTo: null,
            createdBy: userId,
          }),
        );
      }

      await this.ensureArticleNineAssessments(
        assessments,
        snapshot.applicableArticle,
        cycle.id,
        companyId,
        userId,
      );
    });

    return this.getByYear(companyId, year);
  }

  private async ensureArticleNineAssessments(
    assessments: Repository<StandardAssessment>,
    applicableArticle: number,
    cycleId: string,
    companyId: string,
    userId: string,
  ): Promise<void> {
    if (applicableArticle !== 9) return;
    const existing = await assessments.find({ where: { cycleId, companyId } });
    const existingCodes = new Set(
      existing.map((assessment) => assessment.standardCode),
    );
    const missing = ARTICLE_NINE_STANDARDS.filter(
      (standard) => !existingCodes.has(standard.code),
    ).map((standard) =>
      assessments.create({
        id: randomUUID(),
        cycleId,
        companyId,
        standardCode: standard.code,
        preparationStatus: StandardPreparationStatus.NOT_STARTED,
        selfAssessmentStatus: StandardSelfAssessmentStatus.NOT_EVALUATED,
        observation: null,
        reviewedBy: null,
        reviewedAt: null,
        updatedBy: userId,
        version: 1,
        selectedEvidence: [],
        responsibleEmployeeId: null,
        responsibleNameSnapshot: null,
        responsibilityCollaborators: [],
        responsibilityUpdatedAt: null,
        responsibilityUpdatedBy: null,
      }),
    );
    if (missing.length > 0) await assessments.save(missing);
  }

  async updateAssessment(
    companyId: string,
    userId: string,
    standardCode: string,
    dto: UpdateStandardAssessmentDto,
    now = new Date(),
    allowedTargetTypes = allowedEvidenceTargetTypes([]),
  ) {
    this.requireArticleNineStandard(standardCode);
    const normalized = normalizeAssessmentUpdate(dto);
    const year = Number(dateInColombia(now).slice(0, 4));
    const cycle = await this.requireArticleNineCycle(companyId, year);
    const selectedEvidence = await this.resolveSelectedEvidence(
      companyId,
      year,
      standardCode,
      normalized.evidenceVersionIds ?? [],
      allowedTargetTypes,
    );

    await this.dataSource.transaction(async (manager) => {
      const assessments = manager.getRepository(StandardAssessment);
      const history = manager.getRepository(StandardAssessmentHistory);
      const assessment = await assessments.findOne({
        where: { cycleId: cycle.id, companyId, standardCode },
        lock: { mode: 'pessimistic_write' },
      });
      if (!assessment) throw new NotFoundException();

      const changed = this.assessmentDecisionChanged(
        assessment,
        normalized,
        selectedEvidence,
      );
      if (!changed) return;

      await history.save(
        history.create({
          id: randomUUID(),
          assessmentId: assessment.id,
          cycleId: assessment.cycleId,
          companyId,
          standardCode,
          previousPreparationStatus: assessment.preparationStatus,
          newPreparationStatus: assessment.preparationStatus,
          previousSelfAssessmentStatus: assessment.selfAssessmentStatus,
          newSelfAssessmentStatus: normalized.selfAssessmentStatus,
          previousObservation: assessment.observation,
          newObservation: normalized.observation ?? null,
          previousSelectedEvidence: assessment.selectedEvidence ?? [],
          newSelectedEvidence: selectedEvidence,
          changedBy: userId,
        }),
      );

      assessment.selfAssessmentStatus = normalized.selfAssessmentStatus;
      assessment.observation = normalized.observation ?? null;
      assessment.selectedEvidence = selectedEvidence;
      assessment.reviewedBy =
        normalized.selfAssessmentStatus ===
        StandardSelfAssessmentStatus.NOT_EVALUATED
          ? null
          : userId;
      assessment.reviewedAt =
        normalized.selfAssessmentStatus ===
        StandardSelfAssessmentStatus.NOT_EVALUATED
          ? null
          : now;
      assessment.updatedBy = userId;
      assessment.version += 1;
      await assessments.save(assessment);
    });

    return this.getByYear(companyId, year);
  }

  async getResponsibilityOptions(companyId: string) {
    const employees = await this.employeeRepository.find({
      where: { isActive: true, workCenter: { companyId } },
      order: { firstName: 'ASC', lastName: 'ASC' },
    });
    return employees.map((employee) => ({
      employee_id: employee.id,
      name: this.employeeName(employee),
    }));
  }

  async updateResponsibility(
    companyId: string,
    userId: string,
    standardCode: string,
    update: StandardResponsibilityUpdate,
    now = new Date(),
  ) {
    this.requireArticleNineStandard(standardCode);
    this.requireDistinctResponsibility(update);
    const year = Number(dateInColombia(now).slice(0, 4));
    const cycle = await this.requireArticleNineCycle(companyId, year);

    await this.dataSource.transaction(async (manager) => {
      const assessments = manager.getRepository(StandardAssessment);
      const employees = manager.getRepository(Employee);
      const history = manager.getRepository(StandardResponsibilityHistory);
      const assessment = await assessments.findOne({
        where: { cycleId: cycle.id, companyId, standardCode },
        lock: { mode: 'pessimistic_write' },
      });
      if (!assessment) throw new NotFoundException();

      const requestedIds = [
        update.primaryEmployeeId,
        ...update.collaboratorEmployeeIds,
      ];
      const activePeople = await employees.find({
        where: {
          id: In(requestedIds),
          isActive: true,
          workCenter: { companyId },
        },
        relations: { workCenter: true },
      });
      if (activePeople.length !== requestedIds.length) {
        throw new ValidationException([
          {
            field: 'primary_employee_id',
            message: 'Selecciona únicamente personas activas de esta empresa.',
          },
        ]);
      }

      const personById = new Map(
        activePeople.map((employee) => [employee.id, employee]),
      );
      const primary = personById.get(update.primaryEmployeeId)!;
      const collaborators = update.collaboratorEmployeeIds.map((employeeId) =>
        this.personSnapshot(personById.get(employeeId)!),
      );
      if (
        !this.responsibilityChanged(
          assessment,
          update.primaryEmployeeId,
          collaborators,
        )
      ) {
        return;
      }

      const primaryName = this.employeeName(primary);
      await history.save(
        history.create({
          id: randomUUID(),
          assessmentId: assessment.id,
          cycleId: assessment.cycleId,
          companyId,
          standardCode,
          previousPrimaryEmployeeId: assessment.responsibleEmployeeId,
          previousPrimaryName: assessment.responsibleNameSnapshot,
          newPrimaryEmployeeId: primary.id,
          newPrimaryName: primaryName,
          previousCollaborators: assessment.responsibilityCollaborators,
          newCollaborators: collaborators,
          changedBy: userId,
        }),
      );

      assessment.responsibleEmployeeId = primary.id;
      assessment.responsibleNameSnapshot = primaryName;
      assessment.responsibilityCollaborators = collaborators;
      assessment.responsibilityUpdatedAt = now;
      assessment.responsibilityUpdatedBy = userId;
      assessment.updatedBy = userId;
      assessment.version += 1;
      await assessments.save(assessment);
    });

    return this.getByYear(companyId, year);
  }

  private requireArticleNineStandard(standardCode: string): void {
    if (
      ARTICLE_NINE_STANDARDS.some((standard) => standard.code === standardCode)
    ) {
      return;
    }
    throw new ValidationException([
      {
        field: 'standard_code',
        message: 'El código del estándar no pertenece al Artículo 9.',
      },
    ]);
  }

  private async requireArticleNineCycle(companyId: string, year: number) {
    const cycle = await this.cycleRepository.findOne({
      where: { companyId, year },
    });
    if (!cycle) throw new NotFoundException();
    const applicability = await this.applicabilityRepository.findOne({
      where: { cycleId: cycle.id, companyId, effectiveTo: IsNull() },
      order: { version: 'DESC' },
    });
    if (applicability?.applicableArticle === 9) return cycle;
    throw new ValidationException([
      {
        field: 'standard_code',
        message:
          'El Artículo 9 no corresponde a la aplicabilidad vigente de la empresa.',
      },
    ]);
  }

  async synchronizePreparation(
    companyId: string,
    userId: string,
    year: number,
    statuses: ReadonlyMap<string, StandardPreparationStatus>,
  ) {
    await this.dataSource.transaction(async (manager) => {
      const cycles = manager.getRepository(ComplianceCycle);
      const assessments = manager.getRepository(StandardAssessment);
      const history = manager.getRepository(StandardAssessmentHistory);
      const cycle = await cycles.findOne({ where: { companyId, year } });
      if (!cycle) throw new NotFoundException();
      const current = await assessments.find({
        where: { companyId, cycleId: cycle.id },
      });
      const changedAssessments: StandardAssessment[] = [];
      const historyEntries: StandardAssessmentHistory[] = [];

      for (const assessment of current) {
        const nextStatus = statuses.get(assessment.standardCode);
        if (!nextStatus || nextStatus === assessment.preparationStatus)
          continue;

        historyEntries.push(
          history.create({
            id: randomUUID(),
            assessmentId: assessment.id,
            cycleId: assessment.cycleId,
            companyId,
            standardCode: assessment.standardCode,
            previousPreparationStatus: assessment.preparationStatus,
            newPreparationStatus: nextStatus,
            previousSelfAssessmentStatus: assessment.selfAssessmentStatus,
            newSelfAssessmentStatus: assessment.selfAssessmentStatus,
            previousObservation: assessment.observation,
            newObservation: assessment.observation,
            previousSelectedEvidence: assessment.selectedEvidence ?? [],
            newSelectedEvidence: assessment.selectedEvidence ?? [],
            changedBy: userId,
          }),
        );
        assessment.preparationStatus = nextStatus;
        assessment.updatedBy = userId;
        assessment.version += 1;
        changedAssessments.push(assessment);
      }

      if (historyEntries.length > 0) {
        await history.save(historyEntries);
        await assessments.save(changedAssessments);
      }
    });

    return this.getByYear(companyId, year);
  }

  async getByYear(companyId: string, year: number) {
    const cycle = await this.cycleRepository.findOne({
      where: { companyId, year },
    });
    if (!cycle) throw new NotFoundException();

    const [versions, assessments, evidenceLinks] = await Promise.all([
      this.applicabilityRepository.find({
        where: { cycleId: cycle.id, companyId },
        order: { version: 'ASC' },
      }),
      this.assessmentRepository.find({
        where: { cycleId: cycle.id, companyId },
        order: { standardCode: 'ASC' },
      }),
      this.evidenceLinkRepository.find({
        where: {
          companyId,
          standardCode: In(
            ARTICLE_NINE_STANDARDS.map((standard) => standard.code),
          ),
          document: {
            validityYear: year,
            sensitivity: Not(EvidenceSensitivity.MEDICAL),
          },
        },
        relations: { document: true },
      }),
    ]);
    const currentApplicability = versions.at(-1);
    if (!currentApplicability) throw new NotFoundException();

    const today = dateInColombia(new Date());
    return {
      id: cycle.id,
      year: cycle.year,
      status: cycle.status,
      start_date: cycle.startDate,
      end_date: cycle.endDate,
      current_applicability: this.toApplicabilityView(currentApplicability),
      applicability_history: versions.map((version) =>
        this.toApplicabilityView(version),
      ),
      assessments: assessments.map((assessment) => ({
        id: assessment.id,
        standard_code: assessment.standardCode,
        preparation_status: assessment.preparationStatus,
        self_assessment_status: assessment.selfAssessmentStatus,
        observation: assessment.observation,
        reviewed_at: assessment.reviewedAt,
        updated_at: assessment.updatedAt,
        selected_evidence: (assessment.selectedEvidence ?? []).map(
          (evidence) => ({
            version_id: evidence.versionId,
            document_id: evidence.documentId,
            original_name: evidence.originalName,
            version: evidence.version,
            content_hash: evidence.contentHash,
            classification: evidence.classification,
          }),
        ),
        evidence_vigency: this.evidenceVigencyFor(
          evidenceLinks,
          assessment.standardCode,
          cycle.year,
          today,
        ),
        responsibility: assessment.responsibleEmployeeId
          ? {
              primary: {
                employee_id: assessment.responsibleEmployeeId,
                name: assessment.responsibleNameSnapshot,
              },
              collaborators: (assessment.responsibilityCollaborators ?? []).map(
                (person) => ({
                  employee_id: person.employeeId,
                  name: person.name,
                }),
              ),
              updated_at: assessment.responsibilityUpdatedAt,
            }
          : null,
      })),
    };
  }

  private snapshotOf(
    version: ComplianceApplicabilityVersion,
  ): ApplicabilitySnapshot {
    return {
      employeeCount: version.employeeCount,
      riskClass: version.riskClass,
      applicableArticle: version.applicableArticle,
      applicableStandardCount: version.applicableStandardCount,
    };
  }

  private toApplicabilityView(version: ComplianceApplicabilityVersion) {
    return {
      version: version.version,
      employee_count: version.employeeCount,
      risk_class: version.riskClass,
      applicable_article: version.applicableArticle,
      applicable_standard_count: version.applicableStandardCount,
      effective_from: version.effectiveFrom,
      effective_to: version.effectiveTo,
    };
  }

  private requireDistinctResponsibility(
    update: StandardResponsibilityUpdate,
  ): void {
    const collaborators = new Set(update.collaboratorEmployeeIds);
    if (
      collaborators.size === update.collaboratorEmployeeIds.length &&
      !collaborators.has(update.primaryEmployeeId)
    ) {
      return;
    }
    throw new ValidationException([
      {
        field: 'collaborator_employee_ids',
        message:
          'La persona responsable no puede repetirse entre los colaboradores.',
      },
    ]);
  }

  private responsibilityChanged(
    assessment: StandardAssessment,
    primaryEmployeeId: string,
    collaborators: StandardResponsibilityPersonSnapshot[],
  ): boolean {
    if (assessment.responsibleEmployeeId !== primaryEmployeeId) return true;
    const current = assessment.responsibilityCollaborators
      .map((person) => person.employeeId)
      .sort();
    const next = collaborators.map((person) => person.employeeId).sort();
    return current.join('|') !== next.join('|');
  }

  private personSnapshot(
    employee: Employee,
  ): StandardResponsibilityPersonSnapshot {
    return { employeeId: employee.id, name: this.employeeName(employee) };
  }

  private employeeName(employee: Employee): string {
    return `${employee.firstName} ${employee.lastName}`.trim();
  }

  private evidenceVigencyFor(
    links: EvidenceLink[],
    standardCode: string,
    year: number,
    today: string,
  ) {
    const summary = summarizeEvidenceVigencies(
      links
        .filter(
          (link) =>
            link.standardCode === standardCode &&
            link.document.validityYear === year &&
            link.document.sensitivity !== EvidenceSensitivity.MEDICAL,
        )
        .map((link) => ({
          documentId: link.documentId,
          validUntil: link.document.validUntil ?? null,
          reviewDueOn: link.document.reviewDueOn ?? null,
          warningDays: link.document.warningDays ?? 30,
        })),
      today,
    );
    return {
      overdue_count: summary.overdueCount,
      due_soon_count: summary.dueSoonCount,
      without_expiry_count: summary.withoutExpiryCount,
      nearest_due_on: summary.nearestDueOn,
    };
  }

  private async resolveSelectedEvidence(
    companyId: string,
    year: number,
    standardCode: string,
    versionIds: string[],
    allowedTargetTypes: EvidenceTargetType[],
  ): Promise<SelectedEvidenceSnapshot[]> {
    if (versionIds.length === 0) return [];
    const versions = await this.evidenceVersionRepository.find({
      where: {
        id: In(versionIds),
        document: {
          companyId,
          validityYear: year,
          sensitivity: Not(EvidenceSensitivity.MEDICAL),
        },
      },
      relations: { document: { links: true } },
    });
    const allowed = versions.filter(
      (version) =>
        version.document.companyId === companyId &&
        version.document.validityYear === year &&
        version.document.sensitivity !== EvidenceSensitivity.MEDICAL &&
        version.document.links.some(
          (link) =>
            link.standardCode === standardCode &&
            allowedTargetTypes.includes(link.targetType),
        ),
    );
    if (allowed.length !== versionIds.length) {
      throw new ValidationException([
        {
          field: 'evidence_version_ids',
          message:
            'Selecciona únicamente evidencias autorizadas de este estándar y vigencia.',
        },
      ]);
    }
    const byId = new Map(allowed.map((version) => [version.id, version]));
    return versionIds.map((versionId) => {
      const version = byId.get(versionId)!;
      return {
        versionId: version.id,
        documentId: version.documentId,
        originalName: version.originalName,
        version: version.versionNumber,
        contentHash: version.contentHash,
        classification: version.document.classification,
      };
    });
  }

  private selectedEvidenceChanged(
    current: SelectedEvidenceSnapshot[],
    next: SelectedEvidenceSnapshot[],
  ): boolean {
    return (
      current.map(({ versionId }) => versionId).join('|') !==
      next.map(({ versionId }) => versionId).join('|')
    );
  }

  private assessmentDecisionChanged(
    assessment: StandardAssessment,
    update: AssessmentUpdate,
    selectedEvidence: SelectedEvidenceSnapshot[],
  ): boolean {
    return (
      assessment.selfAssessmentStatus !== update.selfAssessmentStatus ||
      assessment.observation !== update.observation ||
      this.selectedEvidenceChanged(
        assessment.selectedEvidence ?? [],
        selectedEvidence,
      )
    );
  }
}
