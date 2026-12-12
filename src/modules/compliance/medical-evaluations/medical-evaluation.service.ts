import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { EvidenceService } from '@modules/evidence/evidence.service';
import { AuditEvent } from '@modules/evidence/entities/audit-event.entity';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { UpsertMedicalEvaluationDto } from './dtos/upsert-medical-evaluation.dto';
import { MedicalEvaluationRevision } from './entities/medical-evaluation-revision.entity';
import { MedicalEvaluation } from './entities/medical-evaluation.entity';
import {
  MedicalEvaluationAccessLevel,
  projectMedicalEvaluationOverview,
} from './services/medical-evaluation-access';
import {
  evaluateMedicalSurveillance,
  MedicalEvaluationDueStatus,
} from './services/medical-evaluation-evaluator';
import { MEDICAL_EVALUATION_PRIVACY_NOTICE } from './types/medical-evaluation.types';
import { SharedComplianceDomain } from '../cycles/services/shared-standard-context';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { evaluateMedicalProviderProfile } from './services/medical-provider-profile-policy';

export interface UploadedMedicalEvaluationFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class MedicalEvaluationService {
  constructor(
    @InjectRepository(MedicalEvaluation)
    private readonly evaluationRepository: Repository<MedicalEvaluation>,
    @InjectRepository(MedicalEvaluationRevision)
    private readonly revisionRepository: Repository<MedicalEvaluationRevision>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(AuditEvent)
    private readonly auditRepository: Repository<AuditEvent>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async getOverview(
    companyId: string,
    accessLevel: MedicalEvaluationAccessLevel,
    actorId?: string,
  ) {
    const [workers, evaluations, context] = await Promise.all([
      this.employeeRepository
        .createQueryBuilder('employee')
        .innerJoin('employee.workCenter', 'workCenter')
        .where('workCenter.company_id = :companyId', { companyId })
        .orderBy('employee.is_active', 'DESC')
        .addOrderBy('employee.first_name', 'ASC')
        .addOrderBy('employee.last_name', 'ASC')
        .getMany(),
      this.evaluationRepository.find({
        where: { companyId },
        order: { evaluationDate: 'DESC', createdAt: 'DESC' },
      }),
      this.standardContext.resolve(
        companyId,
        new Date(),
        SharedComplianceDomain.MEDICAL_EVALUATIONS,
      ),
    ]);
    const evidence =
      accessLevel === MedicalEvaluationAccessLevel.INDIVIDUAL
        ? await this.evidenceService.listDomainEvidence(
            companyId,
            EvidenceTargetType.MEDICAL_EVALUATION,
            evaluations.map((record) => record.id),
          )
        : [];
    for (const record of evaluations) {
      record.evidence = evidence.filter((item) => item.targetId === record.id);
    }
    const activeIds = workers
      .filter((worker) => worker.isActive)
      .map((worker) => worker.id);
    const evaluation = evaluateMedicalSurveillance(activeIds, evaluations);
    const overview = projectMedicalEvaluationOverview(
      {
        summary: evaluation.summary,
        workers: workers.map((worker) => ({
          id: worker.id,
          first_name: worker.firstName,
          last_name: worker.lastName,
          document_number: worker.documentNumber,
          is_active: worker.isActive,
        })),
        evaluations: evaluations.map((record) => {
          const isLatest =
            evaluation.latestByEmployee.get(record.employeeId)?.id ===
            record.id;
          const currentEvidence = record.evidence
            .filter((item) => item.isCurrent)
            .sort((left, right) => right.version - left.version)[0];
          return {
            id: record.id,
            employee_id: record.employeeId,
            type: record.type,
            evaluation_date: record.evaluationDate,
            provider_name: record.providerName,
            provider_license: record.providerLicense,
            provider_qualification: record.providerQualification,
            provider_department: record.providerDepartment,
            provider_experience_months: record.providerExperienceMonths,
            provider_health_authority_registration:
              record.providerHealthAuthorityRegistration,
            aptitude: record.aptitude,
            recommendations: record.recommendations,
            restrictions: record.restrictions,
            next_evaluation_date: record.nextEvaluationDate,
            version: record.version,
            is_latest_for_worker: isLatest,
            due_status:
              isLatest &&
              workers.find((worker) => worker.id === record.employeeId)
                ?.isActive
                ? (evaluation.statusByEmployee.get(record.employeeId) ??
                  MedicalEvaluationDueStatus.WITHOUT_EVALUATION)
                : null,
            evidence: currentEvidence
              ? {
                  id: currentEvidence.id,
                  original_name: currentEvidence.originalName,
                  mime_type: currentEvidence.mimeType,
                  size_bytes: currentEvidence.sizeBytes,
                  version: currentEvidence.version,
                  uploaded_at: currentEvidence.uploadedAt,
                }
              : null,
            updated_at: record.updatedAt,
          };
        }),
      },
      accessLevel,
    );
    if (
      actorId &&
      accessLevel === MedicalEvaluationAccessLevel.INDIVIDUAL &&
      evaluations.length
    ) {
      await this.auditRepository.save(
        evaluations.map((record) =>
          this.auditRepository.create({
            id: randomUUID(),
            companyId,
            actorId,
            action: 'medical_evaluation.viewed',
            entityType: 'medical_evaluation',
            entityId: record.id,
            safeSummary: { access_level: accessLevel },
          }),
        ),
      );
    }
    return {
      ...overview,
      privacy_notice: MEDICAL_EVALUATION_PRIVACY_NOTICE,
      standard_context: {
        applicable_article: context.applicableArticle,
        standard_codes: context.standardCodes,
      },
      validation_scope:
        'El registro apoya el seguimiento ocupacional y no reemplaza la valoración del médico ni certifica por sí mismo el cumplimiento.',
    };
  }

  async upsert(
    companyId: string,
    userId: string,
    evaluationId: string,
    dto: UpsertMedicalEvaluationDto,
  ) {
    await this.requireCompanyEmployee(companyId, dto.employeeId);
    if (dto.nextEvaluationDate && dto.nextEvaluationDate < dto.evaluationDate) {
      throw new ValidationException([
        {
          field: 'next_evaluation_date',
          message:
            'La próxima evaluación no puede ser anterior a la evaluación realizada.',
        },
      ]);
    }
    const providerErrors = evaluateMedicalProviderProfile({
      qualification: dto.providerQualification,
      license: dto.providerLicense,
      department: dto.providerDepartment ?? null,
      experienceMonths: dto.providerExperienceMonths ?? null,
      healthAuthorityRegistration:
        dto.providerHealthAuthorityRegistration ?? null,
    });
    if (providerErrors.length > 0)
      throw new ValidationException(providerErrors);
    await this.dataSource.transaction(async (manager) => {
      const evaluations = manager.getRepository(MedicalEvaluation);
      const existing = await evaluations.findOne({
        where: { id: evaluationId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      const record =
        existing ??
        evaluations.create({
          id: evaluationId,
          companyId,
          version: 0,
          createdBy: userId,
        });
      Object.assign(record, {
        employeeId: dto.employeeId,
        type: dto.type,
        evaluationDate: dto.evaluationDate,
        providerName: dto.providerName.trim(),
        providerLicense: this.optionalText(dto.providerLicense),
        providerQualification: dto.providerQualification,
        providerDepartment: this.optionalText(dto.providerDepartment),
        providerExperienceMonths: dto.providerExperienceMonths ?? null,
        providerHealthAuthorityRegistration: this.optionalText(
          dto.providerHealthAuthorityRegistration,
        ),
        aptitude: dto.aptitude,
        recommendations: this.optionalText(dto.recommendations),
        restrictions: this.optionalText(dto.restrictions),
        nextEvaluationDate: dto.nextEvaluationDate || null,
        version: record.version + 1,
        updatedBy: userId,
      });
      await evaluations.save(record);
      await manager.getRepository(MedicalEvaluationRevision).save(
        manager.getRepository(MedicalEvaluationRevision).create({
          id: randomUUID(),
          companyId,
          evaluationId: record.id,
          version: record.version,
          snapshot: this.snapshot(record),
          changedBy: userId,
        }),
      );
    });
    return this.getOverview(
      companyId,
      MedicalEvaluationAccessLevel.INDIVIDUAL,
      userId,
    );
  }

  async uploadEvidence(
    companyId: string,
    userId: string,
    evaluationId: string,
    file: UploadedMedicalEvaluationFile,
  ) {
    const evaluation = await this.requireEvaluation(companyId, evaluationId);
    const context = await this.standardContext.resolve(
      companyId,
      evaluation.evaluationDate,
      SharedComplianceDomain.MEDICAL_EVALUATIONS,
    );
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId: userId,
      validityYear: Number(evaluation.evaluationDate.slice(0, 4)),
      classification: 'medical_certificate',
      sensitivity: EvidenceSensitivity.MEDICAL,
      target: { type: EvidenceTargetType.MEDICAL_EVALUATION, id: evaluationId },
      standardCodes: context.standardCodes,
      file,
    });
    return this.getOverview(
      companyId,
      MedicalEvaluationAccessLevel.INDIVIDUAL,
      userId,
    );
  }

  async downloadEvidence(
    companyId: string,
    actorId: string,
    evidenceId: string,
  ) {
    return this.evidenceService.downloadVersion(companyId, actorId, evidenceId);
  }

  async getHistory(companyId: string, actorId: string, evaluationId: string) {
    await this.requireEvaluation(companyId, evaluationId);
    const revisions = await this.revisionRepository.find({
      where: { companyId, evaluationId },
      relations: { changedByUser: true },
      order: { version: 'DESC' },
    });
    await this.auditRepository.save(
      this.auditRepository.create({
        id: randomUUID(),
        companyId,
        actorId,
        action: 'medical_evaluation.history_viewed',
        entityType: 'medical_evaluation',
        entityId: evaluationId,
        safeSummary: { revision_count: revisions.length },
      }),
    );
    return revisions.map((revision) => ({
      version: revision.version,
      snapshot: revision.snapshot,
      changed_at: revision.createdAt,
      changed_by:
        `${revision.changedByUser.firstName} ${revision.changedByUser.lastName}`.trim(),
    }));
  }

  private async requireCompanyEmployee(companyId: string, employeeId: string) {
    const employee = await this.employeeRepository
      .createQueryBuilder('employee')
      .innerJoin('employee.workCenter', 'workCenter')
      .where('employee.id = :employeeId', { employeeId })
      .andWhere('workCenter.company_id = :companyId', { companyId })
      .getOne();
    if (!employee) throw new NotFoundException();
    return employee;
  }

  private async requireEvaluation(companyId: string, evaluationId: string) {
    const evaluation = await this.evaluationRepository.findOne({
      where: { id: evaluationId, companyId },
    });
    if (!evaluation) throw new NotFoundException();
    return evaluation;
  }

  private optionalText(value: string | null | undefined): string | null {
    const normalized = value?.trim();
    return normalized || null;
  }

  private snapshot(record: MedicalEvaluation): Record<string, unknown> {
    return {
      employee_id: record.employeeId,
      type: record.type,
      evaluation_date: record.evaluationDate,
      provider_name: record.providerName,
      provider_license: record.providerLicense,
      provider_qualification: record.providerQualification,
      provider_department: record.providerDepartment,
      provider_experience_months: record.providerExperienceMonths,
      provider_health_authority_registration:
        record.providerHealthAuthorityRegistration,
      aptitude: record.aptitude,
      recommendations: record.recommendations,
      restrictions: record.restrictions,
      next_evaluation_date: record.nextEvaluationDate,
    };
  }
}
