import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { AuditEvent } from '@modules/evidence/entities/audit-event.entity';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceVersionView,
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { SharedComplianceDomain } from '../cycles/services/shared-standard-context';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { MedicalEvaluation } from '../medical-evaluations/entities/medical-evaluation.entity';
import { UploadedMedicalEvaluationFile } from '../medical-evaluations/medical-evaluation.service';
import {
  UpdateMedicalRestrictionActionDto,
  UpsertMedicalRestrictionDto,
} from './medical-restriction.dto';
import { MedicalRestrictionRevision } from './entities/medical-restriction-revision.entity';
import { MedicalRestriction } from './entities/medical-restriction.entity';
import {
  MedicalActionType,
  MedicalReferralType,
  MEDICAL_RESTRICTION_PRIVACY_NOTICE,
  MedicalRestrictionStatus,
} from './medical-restriction.types';
import {
  MedicalRestrictionAccessLevel,
  projectMedicalRestrictionOverview,
  validateMedicalRestrictionFollowUp,
} from './services/medical-restriction-policy';

@Injectable()
export class MedicalRestrictionService {
  constructor(
    @InjectRepository(MedicalRestriction)
    private readonly restrictionRepository: Repository<MedicalRestriction>,
    @InjectRepository(MedicalRestrictionRevision)
    private readonly revisionRepository: Repository<MedicalRestrictionRevision>,
    @InjectRepository(MedicalEvaluation)
    private readonly evaluationRepository: Repository<MedicalEvaluation>,
    @InjectRepository(AuditEvent)
    private readonly auditRepository: Repository<AuditEvent>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async getOverview(
    companyId: string,
    actorId: string,
    accessLevel: MedicalRestrictionAccessLevel,
  ) {
    const records = await this.restrictionRepository.find({
      where: { companyId },
      relations: { evaluation: { employee: true } },
      order: { dueOn: 'ASC', createdAt: 'DESC' },
    });
    const today = new Date().toISOString().slice(0, 10);
    const evidence =
      accessLevel === MedicalRestrictionAccessLevel.CLINICAL
        ? await this.evidenceService.listDomainEvidence(
            companyId,
            EvidenceTargetType.MEDICAL_RESTRICTION,
            records.map((record) => record.id),
          )
        : [];
    const summary = {
      total: records.length,
      pending: records.filter((record) =>
        [
          MedicalRestrictionStatus.PENDING,
          MedicalRestrictionStatus.IN_PROGRESS,
        ].includes(record.status),
      ).length,
      overdue: records.filter(
        (record) =>
          record.dueOn &&
          record.dueOn < today &&
          ![
            MedicalRestrictionStatus.IMPLEMENTED,
            MedicalRestrictionStatus.CLOSED,
          ].includes(record.status),
      ).length,
      implemented: records.filter((record) =>
        [
          MedicalRestrictionStatus.IMPLEMENTED,
          MedicalRestrictionStatus.CLOSED,
        ].includes(record.status),
      ).length,
    };
    const cases = records.map((record) =>
      this.toCase(
        record,
        evidence.filter((item) => item.targetId === record.id),
      ),
    );
    if (
      accessLevel !== MedicalRestrictionAccessLevel.AGGREGATE &&
      records.length
    ) {
      await this.auditViews(companyId, actorId, accessLevel, records);
    }
    const projected = projectMedicalRestrictionOverview(
      { summary, cases },
      accessLevel,
    );
    return {
      ...projected,
      privacy_notice: MEDICAL_RESTRICTION_PRIVACY_NOTICE,
      validation_scope:
        'El seguimiento documenta la respuesta empresarial y no reemplaza el criterio del profesional de salud ni declara por sí mismo el cumplimiento.',
    };
  }

  async upsertClinical(
    companyId: string,
    actorId: string,
    restrictionId: string,
    dto: UpsertMedicalRestrictionDto,
  ) {
    const evaluation = await this.requireEvaluation(
      companyId,
      dto.evaluationId,
    );
    if (
      !evaluation.restrictions?.trim() &&
      !evaluation.recommendations?.trim()
    ) {
      throw new ValidationException([
        {
          field: 'evaluation_id',
          message:
            'El concepto seleccionado no contiene restricciones ni recomendaciones.',
        },
      ]);
    }
    if (dto.validUntil && dto.validUntil < evaluation.evaluationDate) {
      throw new ValidationException([
        {
          field: 'valid_until',
          message:
            'La vigencia no puede terminar antes de la emisión del concepto.',
        },
      ]);
    }
    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(MedicalRestriction);
      const existing = await repository.findOne({
        where: { id: restrictionId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      const duplicate = await repository.findOne({
        where: { companyId, evaluationId: dto.evaluationId },
      });
      if (duplicate && duplicate.id !== restrictionId) {
        throw new ValidationException([
          {
            field: 'evaluation_id',
            message: 'Este concepto ya tiene un seguimiento empresarial.',
          },
        ]);
      }
      const record =
        existing ??
        repository.create({
          id: restrictionId,
          companyId,
          actionType: MedicalActionType.PENDING,
          status: MedicalRestrictionStatus.PENDING,
          referralType: MedicalReferralType.NONE,
          responsibleName: null,
          dueOn: null,
          implementedOn: null,
          followUpOn: null,
          result: null,
          referralFiledOn: null,
          referralReference: null,
          version: 0,
          createdBy: actorId,
        });
      Object.assign(record, {
        evaluationId: dto.evaluationId,
        recommendationType: dto.recommendationType,
        validUntil: dto.validUntil || null,
        operationalInstruction: dto.operationalInstruction.trim(),
        version: record.version + 1,
        updatedBy: actorId,
      });
      await repository.save(record);
      await this.saveRevision(manager, record, actorId);
    });
    return this.getOverview(
      companyId,
      actorId,
      MedicalRestrictionAccessLevel.CLINICAL,
    );
  }

  async updateAction(
    companyId: string,
    actorId: string,
    restrictionId: string,
    dto: UpdateMedicalRestrictionActionDto,
    accessLevel: MedicalRestrictionAccessLevel,
  ) {
    const record = await this.requireRestriction(companyId, restrictionId);
    const evaluation = await this.requireEvaluation(
      companyId,
      record.evaluationId,
    );
    const errors = validateMedicalRestrictionFollowUp({
      issuedOn: evaluation.evaluationDate,
      dueOn: dto.dueOn,
      status: dto.status,
      implementedOn: dto.implementedOn || null,
      followUpOn: dto.followUpOn || null,
      result: dto.result || null,
      referralType: dto.referralType,
      referralFiledOn: dto.referralFiledOn || null,
      referralReference: dto.referralReference || null,
    });
    if (errors.length) throw new ValidationException(errors);
    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(MedicalRestriction);
      const locked = await repository.findOne({
        where: { id: restrictionId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!locked) throw new NotFoundException();
      Object.assign(locked, {
        actionType: dto.actionType,
        status: dto.status,
        responsibleName: dto.responsibleName.trim(),
        dueOn: dto.dueOn,
        implementedOn: dto.implementedOn || null,
        followUpOn: dto.followUpOn || null,
        result: this.optionalText(dto.result),
        referralType: dto.referralType,
        referralFiledOn: dto.referralFiledOn || null,
        referralReference: this.optionalText(dto.referralReference),
        version: locked.version + 1,
        updatedBy: actorId,
      });
      await repository.save(locked);
      await this.saveRevision(manager, locked, actorId);
    });
    return this.getOverview(companyId, actorId, accessLevel);
  }

  async uploadEvidence(
    companyId: string,
    actorId: string,
    restrictionId: string,
    file: UploadedMedicalEvaluationFile,
  ) {
    const record = await this.requireRestriction(companyId, restrictionId);
    const evaluation = await this.requireEvaluation(
      companyId,
      record.evaluationId,
    );
    const context = await this.standardContext.resolve(
      companyId,
      evaluation.evaluationDate,
      SharedComplianceDomain.MEDICAL_RESTRICTIONS,
    );
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: Number(evaluation.evaluationDate.slice(0, 4)),
      classification: 'medical_restriction_follow_up',
      sensitivity: EvidenceSensitivity.MEDICAL,
      target: { type: EvidenceTargetType.MEDICAL_RESTRICTION, id: record.id },
      standardCodes: context.standardCodes,
      file,
    });
    return this.getOverview(
      companyId,
      actorId,
      MedicalRestrictionAccessLevel.CLINICAL,
    );
  }

  async downloadEvidence(
    companyId: string,
    actorId: string,
    evidenceId: string,
  ) {
    return this.evidenceService.downloadVersion(companyId, actorId, evidenceId);
  }

  async getHistory(companyId: string, actorId: string, restrictionId: string) {
    await this.requireRestriction(companyId, restrictionId);
    const revisions = await this.revisionRepository.find({
      where: { companyId, restrictionId },
      relations: { changedByUser: true },
      order: { version: 'DESC' },
    });
    await this.auditRepository.save(
      this.auditRepository.create({
        id: randomUUID(),
        companyId,
        actorId,
        action: 'medical_restriction.history_viewed',
        entityType: 'medical_restriction',
        entityId: restrictionId,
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

  private async requireEvaluation(companyId: string, evaluationId: string) {
    const evaluation = await this.evaluationRepository.findOne({
      where: { id: evaluationId, companyId },
      relations: { employee: true },
    });
    if (!evaluation) throw new NotFoundException();
    return evaluation;
  }

  private async requireRestriction(companyId: string, restrictionId: string) {
    const record = await this.restrictionRepository.findOne({
      where: { id: restrictionId, companyId },
    });
    if (!record) throw new NotFoundException();
    return record;
  }

  private toCase(record: MedicalRestriction, evidence: EvidenceVersionView[]) {
    const employee = record.evaluation.employee;
    return {
      id: record.id,
      worker: {
        id: employee.id,
        name: `${employee.firstName} ${employee.lastName}`.trim(),
        document_number: employee.documentNumber,
        is_active: employee.isActive,
      },
      operational: {
        instruction: record.operationalInstruction,
        action_type: record.actionType,
        status: record.status,
        responsible_name: record.responsibleName,
        due_on: record.dueOn,
        implemented_on: record.implementedOn,
        follow_up_on: record.followUpOn,
        result: record.result,
        referral_type: record.referralType,
        referral_filed_on: record.referralFiledOn,
        referral_reference: record.referralReference,
        valid_until: record.validUntil,
        version: record.version,
      },
      clinical: {
        evaluation_id: record.evaluationId,
        evaluation_date: record.evaluation.evaluationDate,
        provider_name: record.evaluation.providerName,
        provider_license: record.evaluation.providerLicense,
        aptitude: record.evaluation.aptitude,
        recommendations: record.evaluation.recommendations,
        restrictions: record.evaluation.restrictions,
        recommendation_type: record.recommendationType,
        evidence: evidence
          .filter((item) => item.isCurrent)
          .map((item) => ({
            id: item.id,
            original_name: item.originalName,
            mime_type: item.mimeType,
            size_bytes: item.sizeBytes,
            version: item.version,
            uploaded_at: item.uploadedAt,
          })),
      },
    };
  }

  private async auditViews(
    companyId: string,
    actorId: string,
    accessLevel: MedicalRestrictionAccessLevel,
    records: MedicalRestriction[],
  ) {
    await this.auditRepository.save(
      records.map((record) =>
        this.auditRepository.create({
          id: randomUUID(),
          companyId,
          actorId,
          action: 'medical_restriction.viewed',
          entityType: 'medical_restriction',
          entityId: record.id,
          safeSummary: { access_level: accessLevel },
        }),
      ),
    );
  }

  private async saveRevision(
    manager: DataSource['manager'],
    record: MedicalRestriction,
    actorId: string,
  ) {
    const revisions = manager.getRepository(MedicalRestrictionRevision);
    await revisions.save(
      revisions.create({
        id: randomUUID(),
        companyId: record.companyId,
        restrictionId: record.id,
        version: record.version,
        snapshot: {
          evaluation_id: record.evaluationId,
          recommendation_type: record.recommendationType,
          valid_until: record.validUntil,
          operational_instruction: record.operationalInstruction,
          action_type: record.actionType,
          status: record.status,
          responsible_name: record.responsibleName,
          due_on: record.dueOn,
          implemented_on: record.implementedOn,
          follow_up_on: record.followUpOn,
          result: record.result,
          referral_type: record.referralType,
          referral_filed_on: record.referralFiledOn,
          referral_reference: record.referralReference,
        },
        changedBy: actorId,
      }),
    );
  }

  private optionalText(value: string | null | undefined) {
    return value?.trim() || null;
  }
}
