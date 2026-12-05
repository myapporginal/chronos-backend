import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { UpdateResponsibleDto } from './dtos/update-responsible.dto';
import { SstResponsible } from './entities/sst-responsible.entity';
import { ResponsibleProfileEvaluatorService } from './services/responsible-profile-evaluator.service';
import { EvidenceType } from './types/responsible-sst.types';
import { DesignationService } from '../legal-representative/designation.service';
import { SharedComplianceDomain } from '../cycles/services/shared-standard-context';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';

export interface UploadedEvidenceFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface ResponsibleOverview {
  profile: {
    id: string;
    full_name: string;
    document_type: string;
    document_number: string;
    education_level: string;
    license_number: string;
    license_expires_at: string;
    course_50_hours_completed_at: string;
    experience_months: number;
    designation_date: string;
  } | null;
  evidence: Array<{
    id: string;
    evidence_type: EvidenceType;
    original_name: string;
    mime_type: string;
    size_bytes: number;
    version: number;
    is_current: boolean;
    created_at: Date;
  }>;
  evaluation: {
    status: string;
    completion_percentage: number;
    missing_fields: string[];
    missing_evidence_types: EvidenceType[];
    alerts: Array<{ code: string; level: string; message: string }>;
    can_design_current_scope: boolean;
    validation_scope: string;
  };
  standard_context: {
    applicable_article: number;
    standard_codes: string[];
  };
  legal_representative: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    document_type: string;
    document_number: string;
    job_title: string;
    access_status: string;
  } | null;
  designation: {
    status: string;
    can_accept: boolean;
    acceptance: {
      id: string;
      accepted_at: Date;
      accepted_by: string;
      is_current: boolean;
    } | null;
    letter_available: boolean;
  };
}

@Injectable()
export class ResponsibleSstService {
  constructor(
    @InjectRepository(SstResponsible)
    private readonly responsibleRepository: Repository<SstResponsible>,
    private readonly evaluator: ResponsibleProfileEvaluatorService,
    private readonly evidenceService: EvidenceService,
    private readonly designationService: DesignationService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async getOverview(
    companyId: string,
    userId?: string,
  ): Promise<ResponsibleOverview> {
    const [profile, evidence, context] = await Promise.all([
      this.responsibleRepository.findOne({ where: { companyId } }),
      this.evidenceService
        .listDomainEvidence(companyId, EvidenceTargetType.RESPONSIBLE_SST, [
          companyId,
        ])
        .then((items) =>
          items.filter(
            (item) => item.validityYear === new Date().getFullYear(),
          ),
        ),
      this.standardContext.resolve(
        companyId,
        new Date(),
        SharedComplianceDomain.RESPONSIBLE_SST,
      ),
    ]);
    const designationState = await this.designationService.getState(
      companyId,
      profile,
      userId,
    );
    const currentEvidenceTypes = evidence
      .filter((item) => item.isCurrent)
      .map((item) => item.classification as EvidenceType);
    if (
      designationState.designation.status === 'accepted' &&
      !currentEvidenceTypes.includes(EvidenceType.DESIGNATION)
    ) {
      currentEvidenceTypes.push(EvidenceType.DESIGNATION);
    }
    const evaluation = this.evaluator.evaluate(
      profile,
      currentEvidenceTypes,
      context.applicableArticle,
    );

    return {
      profile: profile
        ? {
            id: profile.id,
            full_name: profile.fullName,
            document_type: profile.documentType,
            document_number: profile.documentNumber,
            education_level: profile.educationLevel,
            license_number: profile.licenseNumber,
            license_expires_at: profile.licenseExpiresAt,
            course_50_hours_completed_at: profile.course50HoursCompletedAt,
            experience_months: profile.experienceMonths,
            designation_date: profile.designationDate,
          }
        : null,
      evidence: evidence.map((item) => ({
        id: item.id,
        evidence_type: item.classification as EvidenceType,
        original_name: item.originalName,
        mime_type: item.mimeType,
        size_bytes: item.sizeBytes,
        version: item.version,
        is_current: item.isCurrent,
        created_at: item.uploadedAt,
      })),
      evaluation: {
        status: evaluation.status,
        completion_percentage: evaluation.completionPercentage,
        missing_fields: evaluation.missingFields,
        missing_evidence_types: evaluation.missingEvidenceTypes,
        alerts: evaluation.alerts,
        can_design_current_scope: evaluation.canDesignCurrentScope,
        validation_scope: evaluation.validationScope,
      },
      standard_context: {
        applicable_article: context.applicableArticle,
        standard_codes: context.standardCodes,
      },
      legal_representative: designationState.representative,
      designation: designationState.designation,
    };
  }

  async saveProfile(
    companyId: string,
    userId: string,
    dto: UpdateResponsibleDto,
  ): Promise<ResponsibleOverview> {
    const existing = await this.responsibleRepository.findOne({
      where: { companyId },
    });
    const profile = existing ?? this.responsibleRepository.create();

    Object.assign(profile, dto, {
      id: existing?.id ?? randomUUID(),
      companyId,
      updatedBy: userId,
    });
    await this.responsibleRepository.save(profile);

    return this.getOverview(companyId, userId);
  }

  async uploadEvidence(
    companyId: string,
    userId: string,
    evidenceType: EvidenceType,
    file: UploadedEvidenceFile,
  ): Promise<ResponsibleOverview> {
    const context = await this.standardContext.resolve(
      companyId,
      new Date(),
      SharedComplianceDomain.RESPONSIBLE_SST,
    );
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId: userId,
      validityYear: new Date().getFullYear(),
      classification: evidenceType,
      sensitivity: EvidenceSensitivity.RESTRICTED,
      target: { type: EvidenceTargetType.RESPONSIBLE_SST, id: companyId },
      standardCodes: context.standardCodes,
      file,
    });

    return this.getOverview(companyId, userId);
  }

  async downloadEvidence(
    companyId: string,
    actorId: string,
    evidenceId: string,
  ) {
    return this.evidenceService.downloadVersion(companyId, actorId, evidenceId);
  }
}
