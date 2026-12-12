import { ConflictException } from '@common/exceptions/conflict.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { User } from '@modules/access-control/users/user.entity';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceFile,
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { SstResponsible } from '../responsible-sst/entities/sst-responsible.entity';
import {
  ReopenHealthDiagnosisDto,
  SaveHealthDiagnosisReportDto,
  SaveHealthDiagnosisSetupDto,
} from './health-diagnosis.dto';
import { HealthDiagnosis } from './entities/health-diagnosis.entity';
import {
  HealthDiagnosisSnapshot,
  HealthDiagnosisStatus,
} from './health-diagnosis.types';
import {
  buildDemographicProfile,
  DemographicWorker,
} from './services/demographic-profile.service';
import { validateHealthDiagnosisClosure } from './services/health-diagnosis-closure';

export type UploadedHealthDiagnosisFile = EvidenceFile;

@Injectable()
export class HealthDiagnosisService {
  constructor(
    @InjectRepository(HealthDiagnosis)
    private readonly diagnosisRepository: Repository<HealthDiagnosis>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(SstResponsible)
    private readonly responsibleRepository: Repository<SstResponsible>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async overview(companyId: string, year: number) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const diagnosis = await this.latest(companyId, year);
    const cutoffDate = diagnosis?.cutoffDate ?? `${year}-12-31`;
    const source = await this.workerSource(companyId);
    const coverage = this.coverageSource(source, cutoffDate);
    const liveProfile = buildDemographicProfile(source, cutoffDate);
    const profile = diagnosis?.profileSnapshot ?? liveProfile;
    const evidence = diagnosis
      ? await this.evidenceService.listDomainEvidence(
          companyId,
          EvidenceTargetType.HEALTH_DIAGNOSIS_REPORT,
          [diagnosis.id],
        )
      : [];
    const currentEvidence = evidence.find((item) => item.isCurrent) ?? null;
    const reportComplete = Boolean(
      diagnosis?.providerName &&
      diagnosis.professionalName &&
      diagnosis.issuedOn &&
      diagnosis.periodStart &&
      diagnosis.periodEnd &&
      diagnosis.evaluatedCount &&
      diagnosis.receiverName &&
      diagnosis.isAnonymized &&
      diagnosis.completedComponents.length === 8 &&
      diagnosis.conclusion &&
      diagnosis.priorities.length,
    );
    const coverageComplete =
      coverage.missingBirthDate === 0 &&
      coverage.missingReportedSex === 0 &&
      coverage.missingEducation === 0;

    return {
      year,
      diagnosis: diagnosis ? this.diagnosisView(diagnosis) : null,
      profile,
      workflow: {
        next_action: !diagnosis
          ? 'prepare_profile'
          : !coverageComplete
            ? 'complete_worker_data'
            : !reportComplete || !currentEvidence
              ? 'record_diagnosis'
              : diagnosis.status === HealthDiagnosisStatus.DRAFT
                ? 'review_and_close'
                : 'closed',
        population_total: profile.populationTotal,
        coverage_complete: coverageComplete,
        report_complete: reportComplete,
        evidence_complete: Boolean(currentEvidence),
        missing_fields: this.missingFieldLabels(coverage),
      },
      evidence: currentEvidence
        ? {
            id: currentEvidence.id,
            document_id: currentEvidence.documentId,
            name: currentEvidence.originalName,
            hash: currentEvidence.contentHash,
            uploaded_at: currentEvidence.uploadedAt,
          }
        : null,
      history: await this.history(companyId, year),
      standard_context: { applicable_article: 9, standard_codes: ['ART9-10'] },
      validation_scope:
        'El cierre deja el diagnóstico listo para revisión; no declara cumplimiento automáticamente.',
    };
  }

  async saveSetup(
    companyId: string,
    actorId: string,
    year: number,
    dto: SaveHealthDiagnosisSetupDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    if (!dto.cutoffDate.startsWith(`${year}-`)) {
      throw validation(
        'cutoff_date',
        'La fecha de corte debe pertenecer a la vigencia.',
      );
    }
    let diagnosis = await this.latest(companyId, year);
    if (diagnosis?.status === HealthDiagnosisStatus.CLOSED) {
      throw new ConflictException(
        'El cierre es inmutable. Abre una corrección para continuar.',
      );
    }
    if (!diagnosis) {
      diagnosis = this.diagnosisRepository.create({
        id: randomUUID(),
        companyId,
        year,
        revision: 1,
        cutoffDate: dto.cutoffDate,
        status: HealthDiagnosisStatus.DRAFT,
        correctionReason: null,
        previousRevisionId: null,
        priorities: [],
        completedComponents: [],
        isAnonymized: false,
        createdBy: actorId,
        updatedBy: actorId,
      });
    } else {
      diagnosis.cutoffDate = dto.cutoffDate;
      diagnosis.updatedBy = actorId;
    }
    await this.diagnosisRepository.save(diagnosis);
    return this.overview(companyId, year);
  }

  async saveReport(
    companyId: string,
    actorId: string,
    year: number,
    dto: SaveHealthDiagnosisReportDto,
  ) {
    const diagnosis = await this.requireDraft(companyId, year);
    if (dto.periodStart > dto.periodEnd) {
      throw validation(
        'period_end',
        'El fin del periodo no puede ser anterior al inicio.',
      );
    }
    const source = await this.workerSource(companyId);
    if (
      dto.evaluatedCount >
      this.activeWorkers(source, diagnosis.cutoffDate).length
    ) {
      throw validation(
        'evaluated_count',
        'La población evaluada supera las personas registradas.',
      );
    }
    Object.assign(diagnosis, {
      providerName: dto.providerName.trim(),
      professionalName: dto.professionalName.trim(),
      professionalLicense: dto.professionalLicense.trim() || null,
      issuedOn: dto.issuedOn,
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
      evaluatedCount: dto.evaluatedCount,
      receiverName: dto.receiverName.trim(),
      isAnonymized: dto.isAnonymized,
      completedComponents: [...new Set(dto.completedComponents)],
      conclusion: dto.conclusion.trim(),
      priorities: dto.priorities.map((priority) => ({
        id: randomUUID(),
        title: priority.title.trim(),
        recommendation: priority.recommendation.trim(),
      })),
      updatedBy: actorId,
    });
    await this.diagnosisRepository.save(diagnosis);
    return this.overview(companyId, year);
  }

  async uploadEvidence(
    companyId: string,
    actorId: string,
    year: number,
    file: UploadedHealthDiagnosisFile,
  ) {
    const diagnosis = await this.requireDraft(companyId, year);
    const saved = await this.evidenceService.saveDomainEvidence({
      documentId: diagnosis.evidenceDocumentId ?? undefined,
      companyId,
      actorId,
      validityYear: year,
      classification: 'aggregated_health_diagnosis',
      sensitivity: EvidenceSensitivity.MEDICAL,
      target: {
        type: EvidenceTargetType.HEALTH_DIAGNOSIS_REPORT,
        id: diagnosis.id,
      },
      standardCodes: ['ART9-10'],
      documentMetadata: { containsOnlyAggregatedData: true },
      file,
    });
    diagnosis.evidenceDocumentId = saved.documentId;
    diagnosis.updatedBy = actorId;
    await this.diagnosisRepository.save(diagnosis);
    return this.overview(companyId, year);
  }

  async close(companyId: string, actorId: string, year: number) {
    const diagnosis = await this.requireDraft(companyId, year);
    const [source, responsible, actor, evidence] = await Promise.all([
      this.workerSource(companyId),
      this.responsibleRepository.findOne({ where: { companyId } }),
      this.userRepository.findOne({ where: { id: actorId, companyId } }),
      this.evidenceService.listDomainEvidence(
        companyId,
        EvidenceTargetType.HEALTH_DIAGNOSIS_REPORT,
        [diagnosis.id],
      ),
    ]);
    const currentEvidence = evidence.find(
      (item) =>
        item.isCurrent && item.documentId === diagnosis.evidenceDocumentId,
    );
    const coverage = this.coverageSource(source, diagnosis.cutoffDate);
    const errors = validateHealthDiagnosisClosure({
      populationTotal: coverage.workers.length,
      missingBirthDate: coverage.missingBirthDate,
      missingReportedSex: coverage.missingReportedSex,
      missingEducation: coverage.missingEducation,
      evidenceDocumentId: currentEvidence?.documentId ?? null,
      isAnonymized: diagnosis.isAnonymized,
      completedComponents: diagnosis.completedComponents,
      conclusion: diagnosis.conclusion ?? '',
      priorityCount: diagnosis.priorities.length,
      responsibleName: responsible?.fullName ?? null,
    });
    if (errors.length) throw new ValidationException(errors);
    if (
      !actor ||
      !responsible ||
      !currentEvidence ||
      !diagnosis.evidenceDocumentId
    )
      throw new NotFoundException();

    const closedAt = new Date();
    const profile = buildDemographicProfile(source, diagnosis.cutoffDate);
    const responsibleSnapshot = {
      id: responsible.id,
      name: responsible.fullName,
      licenseNumber: responsible.licenseNumber,
    };
    const snapshot: HealthDiagnosisSnapshot = {
      year,
      revision: diagnosis.revision,
      cutoffDate: diagnosis.cutoffDate,
      profile,
      report: {
        providerName: diagnosis.providerName!,
        professionalName: diagnosis.professionalName!,
        professionalLicense: diagnosis.professionalLicense,
        issuedOn: diagnosis.issuedOn!,
        periodStart: diagnosis.periodStart!,
        periodEnd: diagnosis.periodEnd!,
        evaluatedCount: diagnosis.evaluatedCount!,
        receiverName: diagnosis.receiverName!,
        completedComponents: diagnosis.completedComponents,
        conclusion: diagnosis.conclusion!,
        priorities: diagnosis.priorities,
        evidenceDocumentId: diagnosis.evidenceDocumentId,
        evidenceContentHash: currentEvidence.contentHash,
      },
      responsible: responsibleSnapshot,
      closedBy: `${actor.firstName} ${actor.lastName}`.trim(),
      closedAt: closedAt.toISOString(),
    };
    diagnosis.status = HealthDiagnosisStatus.CLOSED;
    diagnosis.profileSnapshot = profile;
    diagnosis.closureSnapshot = snapshot;
    diagnosis.responsibleSnapshot = responsibleSnapshot;
    diagnosis.snapshotHash = createHash('sha256')
      .update(JSON.stringify(snapshot))
      .digest('hex');
    diagnosis.closedAt = closedAt;
    diagnosis.closedBy = actorId;
    diagnosis.updatedBy = actorId;
    await this.diagnosisRepository.save(diagnosis);
    return this.overview(companyId, year);
  }

  async reopen(
    companyId: string,
    actorId: string,
    year: number,
    dto: ReopenHealthDiagnosisDto,
  ) {
    const latest = await this.latest(companyId, year);
    if (!latest || latest.status !== HealthDiagnosisStatus.CLOSED) {
      throw new ConflictException('Solo puedes corregir una revisión cerrada.');
    }
    await this.diagnosisRepository.save(
      this.diagnosisRepository.create({
        id: randomUUID(),
        companyId,
        year,
        revision: latest.revision + 1,
        cutoffDate: latest.cutoffDate,
        status: HealthDiagnosisStatus.DRAFT,
        correctionReason: dto.reason.trim(),
        previousRevisionId: latest.id,
        providerName: latest.providerName,
        professionalName: latest.professionalName,
        professionalLicense: latest.professionalLicense,
        issuedOn: latest.issuedOn,
        periodStart: latest.periodStart,
        periodEnd: latest.periodEnd,
        evaluatedCount: latest.evaluatedCount,
        receiverName: latest.receiverName,
        isAnonymized: latest.isAnonymized,
        completedComponents: latest.completedComponents,
        conclusion: latest.conclusion,
        priorities: latest.priorities.map((item) => ({
          ...item,
          id: randomUUID(),
        })),
        evidenceDocumentId: null,
        createdBy: actorId,
        updatedBy: actorId,
      }),
    );
    return this.overview(companyId, year);
  }

  downloadEvidence(companyId: string, actorId: string, versionId: string) {
    return this.evidenceService.downloadDomainVersion(
      companyId,
      actorId,
      versionId,
      EvidenceTargetType.HEALTH_DIAGNOSIS_REPORT,
    );
  }

  private async latest(companyId: string, year: number) {
    return this.diagnosisRepository.findOne({
      where: { companyId, year },
      order: { revision: 'DESC' },
    });
  }

  private async requireDraft(companyId: string, year: number) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const diagnosis = await this.latest(companyId, year);
    if (!diagnosis)
      throw validation('year', 'Primero prepara el perfil de la vigencia.');
    if (diagnosis.status !== HealthDiagnosisStatus.DRAFT) {
      throw new ConflictException(
        'El cierre es inmutable. Abre una corrección para continuar.',
      );
    }
    return diagnosis;
  }

  private async workerSource(companyId: string) {
    const employees = await this.employeeRepository
      .createQueryBuilder('employee')
      .innerJoinAndSelect('employee.workCenter', 'workCenter')
      .leftJoinAndSelect('employee.position', 'position')
      .where('workCenter.company_id = :companyId', { companyId })
      .getMany();
    const workers: DemographicWorker[] = employees.map((employee) => ({
      id: employee.id,
      birthDate: employee.birthDate,
      reportedSex: employee.reportedSex,
      educationLevel: employee.educationLevel,
      entryDate: employee.entryDate,
      exitDate: employee.exitDate,
      workerType: employee.workerType,
      positionName: employee.position?.name ?? null,
      workCenterName: employee.workCenter.name,
    }));
    return workers;
  }

  private diagnosisView(diagnosis: HealthDiagnosis) {
    return {
      id: diagnosis.id,
      revision: diagnosis.revision,
      status: diagnosis.status,
      cutoff_date: diagnosis.cutoffDate,
      correction_reason: diagnosis.correctionReason,
      report: diagnosis.providerName
        ? {
            provider_name: diagnosis.providerName,
            professional_name: diagnosis.professionalName,
            professional_license: diagnosis.professionalLicense,
            issued_on: diagnosis.issuedOn,
            period_start: diagnosis.periodStart,
            period_end: diagnosis.periodEnd,
            evaluated_count: diagnosis.evaluatedCount,
            receiver_name: diagnosis.receiverName,
            is_anonymized: diagnosis.isAnonymized,
            completed_components: diagnosis.completedComponents,
            conclusion: diagnosis.conclusion,
            priorities: diagnosis.priorities,
          }
        : null,
      closure: diagnosis.closedAt
        ? {
            closed_at: diagnosis.closedAt,
            snapshot_hash: diagnosis.snapshotHash,
            responsible: diagnosis.responsibleSnapshot,
          }
        : null,
    };
  }

  private async history(companyId: string, year: number) {
    const rows = await this.diagnosisRepository.find({
      where: { companyId, year },
      order: { revision: 'DESC' },
    });
    return rows.map((item) => ({
      id: item.id,
      revision: item.revision,
      status: item.status,
      correction_reason: item.correctionReason,
      closed_at: item.closedAt,
      snapshot_hash: item.snapshotHash,
    }));
  }

  private activeWorkers(source: DemographicWorker[], cutoffDate: string) {
    return source.filter(
      (worker) =>
        worker.entryDate <= cutoffDate &&
        (!worker.exitDate || worker.exitDate >= cutoffDate),
    );
  }

  private coverageSource(source: DemographicWorker[], cutoffDate: string) {
    const workers = this.activeWorkers(source, cutoffDate);
    return {
      workers,
      missingBirthDate: workers.filter((worker) => !worker.birthDate).length,
      missingReportedSex: workers.filter((worker) => !worker.reportedSex)
        .length,
      missingEducation: workers.filter((worker) => !worker.educationLevel)
        .length,
    };
  }

  private missingFieldLabels(
    source: ReturnType<HealthDiagnosisService['coverageSource']>,
  ) {
    const fields: string[] = [];
    if (source.missingBirthDate) fields.push('Fecha de nacimiento');
    if (source.missingReportedSex) fields.push('Sexo reportado');
    if (source.missingEducation) fields.push('Escolaridad');
    return fields;
  }

  private async requireArticleNine(companyId: string, year: number) {
    const article = await this.standardContext.resolveApplicableArticle(
      companyId,
      `${year}-01-01`,
    );
    if (article !== 9) {
      throw validation('year', 'Este módulo corresponde al Artículo 9.');
    }
  }

  private validateYear(year: number) {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw validation('year', 'La vigencia no es válida.');
    }
  }
}

function validation(field: string, message: string) {
  return new ValidationException([{ field, message }]);
}
