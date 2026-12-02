import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { PrivateStoragePort } from '../storage/private-storage.port';
import { UpsertMedicalEvaluationDto } from './dtos/upsert-medical-evaluation.dto';
import { MedicalEvaluationEvidence } from './entities/medical-evaluation-evidence.entity';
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
    @InjectRepository(MedicalEvaluationEvidence)
    private readonly evidenceRepository: Repository<MedicalEvaluationEvidence>,
    @InjectRepository(MedicalEvaluationRevision)
    private readonly revisionRepository: Repository<MedicalEvaluationRevision>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly dataSource: DataSource,
    private readonly storage: PrivateStoragePort,
  ) {}

  async getOverview(
    companyId: string,
    accessLevel: MedicalEvaluationAccessLevel,
  ) {
    const [workers, evaluations] = await Promise.all([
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
        relations: { evidence: true },
        order: { evaluationDate: 'DESC', createdAt: 'DESC' },
      }),
    ]);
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
                  uploaded_at: currentEvidence.createdAt,
                }
              : null,
            updated_at: record.updatedAt,
          };
        }),
      },
      accessLevel,
    );
    return {
      ...overview,
      privacy_notice: MEDICAL_EVALUATION_PRIVACY_NOTICE,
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
    return this.getOverview(companyId, MedicalEvaluationAccessLevel.INDIVIDUAL);
  }

  async uploadEvidence(
    companyId: string,
    userId: string,
    evaluationId: string,
    file: UploadedMedicalEvaluationFile,
  ) {
    await this.requireEvaluation(companyId, evaluationId);
    const stored = await this.storage.save({
      tenantId: companyId,
      extension: this.extensionFor(file.mimetype),
      content: file.buffer,
    });
    try {
      await this.dataSource.transaction(async (manager) => {
        const evidence = manager.getRepository(MedicalEvaluationEvidence);
        const latest = await evidence.findOne({
          where: { evaluationId, isCurrent: true },
          order: { version: 'DESC' },
        });
        await evidence.update(
          { evaluationId, isCurrent: true },
          { isCurrent: false },
        );
        await evidence.save(
          evidence.create({
            id: randomUUID(),
            companyId,
            evaluationId,
            originalName: file.originalname.slice(0, 255),
            storageKey: stored.key,
            mimeType: file.mimetype,
            sizeBytes: file.size,
            version: (latest?.version ?? 0) + 1,
            isCurrent: true,
            uploadedBy: userId,
          }),
        );
      });
    } catch (error) {
      await this.storage.remove(stored.key);
      throw error;
    }
    return this.getOverview(companyId, MedicalEvaluationAccessLevel.INDIVIDUAL);
  }

  async downloadEvidence(companyId: string, evidenceId: string) {
    const evidence = await this.evidenceRepository.findOne({
      where: { id: evidenceId, companyId },
    });
    if (!evidence) throw new NotFoundException();
    return { evidence, content: await this.storage.read(evidence.storageKey) };
  }

  async getHistory(companyId: string, evaluationId: string) {
    await this.requireEvaluation(companyId, evaluationId);
    const revisions = await this.revisionRepository.find({
      where: { companyId, evaluationId },
      relations: { changedByUser: true },
      order: { version: 'DESC' },
    });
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
      aptitude: record.aptitude,
      recommendations: record.recommendations,
      restrictions: record.restrictions,
      next_evaluation_date: record.nextEvaluationDate,
    };
  }

  private extensionFor(mimeType: string): string {
    return {
      'application/pdf': '.pdf',
      'image/jpeg': '.jpg',
      'image/png': '.png',
    }[mimeType] as string;
  }
}
