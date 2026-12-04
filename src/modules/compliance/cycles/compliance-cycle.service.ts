import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { ApplicabilityService } from '@modules/organization-structure/companies/services/applicability.service';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { ARTICLE_NINE_STANDARDS } from '../standards/article-nine-standards.catalog';
import { UpdateStandardAssessmentDto } from './dtos/update-standard-assessment.dto';
import { ComplianceApplicabilityVersion } from './entities/compliance-applicability-version.entity';
import { ComplianceCycle } from './entities/compliance-cycle.entity';
import { StandardAssessmentHistory } from './entities/standard-assessment-history.entity';
import { StandardAssessment } from './entities/standard-assessment.entity';
import {
  dateInColombia,
  hasApplicabilityChanged,
  normalizeAssessmentUpdate,
  resolveCycleWindow,
} from './services/compliance-cycle-policy';
import {
  ApplicabilitySnapshot,
  ComplianceCycleStatus,
  StandardPreparationStatus,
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

      if (snapshot.applicableArticle === 9) {
        const existing = await assessments.find({
          where: { cycleId: cycle.id, companyId },
        });
        const existingCodes = new Set(
          existing.map((assessment) => assessment.standardCode),
        );
        const missing = ARTICLE_NINE_STANDARDS.filter(
          (standard) => !existingCodes.has(standard.code),
        ).map((standard) =>
          assessments.create({
            id: randomUUID(),
            cycleId: cycle.id,
            companyId,
            standardCode: standard.code,
            preparationStatus: StandardPreparationStatus.NOT_STARTED,
            selfAssessmentStatus: StandardSelfAssessmentStatus.NOT_EVALUATED,
            observation: null,
            reviewedBy: null,
            reviewedAt: null,
            updatedBy: userId,
            version: 1,
          }),
        );
        if (missing.length > 0) await assessments.save(missing);
      }
    });

    return this.getCurrent(companyId, year);
  }

  async updateAssessment(
    companyId: string,
    userId: string,
    standardCode: string,
    dto: UpdateStandardAssessmentDto,
    now = new Date(),
  ) {
    const canonicalStandard = ARTICLE_NINE_STANDARDS.find(
      (standard) => standard.code === standardCode,
    );
    if (!canonicalStandard) {
      throw new ValidationException([
        {
          field: 'standard_code',
          message: 'El código del estándar no pertenece al Artículo 9.',
        },
      ]);
    }

    const normalized = normalizeAssessmentUpdate(dto);
    const year = Number(dateInColombia(now).slice(0, 4));
    const cycle = await this.cycleRepository.findOne({
      where: { companyId, year },
    });
    if (!cycle) throw new NotFoundException();

    const currentApplicability = await this.applicabilityRepository.findOne({
      where: { cycleId: cycle.id, companyId, effectiveTo: IsNull() },
      order: { version: 'DESC' },
    });
    if (currentApplicability?.applicableArticle !== 9) {
      throw new ValidationException([
        {
          field: 'standard_code',
          message:
            'El Artículo 9 no corresponde a la aplicabilidad vigente de la empresa.',
        },
      ]);
    }

    await this.dataSource.transaction(async (manager) => {
      const assessments = manager.getRepository(StandardAssessment);
      const history = manager.getRepository(StandardAssessmentHistory);
      const assessment = await assessments.findOne({
        where: { cycleId: cycle.id, companyId, standardCode },
        lock: { mode: 'pessimistic_write' },
      });
      if (!assessment) throw new NotFoundException();

      const changed =
        assessment.preparationStatus !== normalized.preparationStatus ||
        assessment.selfAssessmentStatus !== normalized.selfAssessmentStatus ||
        assessment.observation !== normalized.observation;
      if (!changed) return;

      await history.save(
        history.create({
          id: randomUUID(),
          assessmentId: assessment.id,
          cycleId: assessment.cycleId,
          companyId,
          standardCode,
          previousPreparationStatus: assessment.preparationStatus,
          newPreparationStatus: normalized.preparationStatus,
          previousSelfAssessmentStatus: assessment.selfAssessmentStatus,
          newSelfAssessmentStatus: normalized.selfAssessmentStatus,
          previousObservation: assessment.observation,
          newObservation: normalized.observation ?? null,
          changedBy: userId,
        }),
      );

      assessment.preparationStatus = normalized.preparationStatus;
      assessment.selfAssessmentStatus = normalized.selfAssessmentStatus;
      assessment.observation = normalized.observation ?? null;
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

    return this.getCurrent(companyId, year);
  }

  private async getCurrent(companyId: string, year: number) {
    const cycle = await this.cycleRepository.findOne({
      where: { companyId, year },
    });
    if (!cycle) throw new NotFoundException();

    const [versions, assessments] = await Promise.all([
      this.applicabilityRepository.find({
        where: { cycleId: cycle.id, companyId },
        order: { version: 'ASC' },
      }),
      this.assessmentRepository.find({
        where: { cycleId: cycle.id, companyId },
        order: { standardCode: 'ASC' },
      }),
    ]);
    const currentApplicability = versions.at(-1);
    if (!currentApplicability) throw new NotFoundException();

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
        standard_code: assessment.standardCode,
        preparation_status: assessment.preparationStatus,
        self_assessment_status: assessment.selfAssessmentStatus,
        observation: assessment.observation,
        reviewed_at: assessment.reviewedAt,
        updated_at: assessment.updatedAt,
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
}
