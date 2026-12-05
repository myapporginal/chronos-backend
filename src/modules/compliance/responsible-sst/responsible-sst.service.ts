import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { CompaniesService } from '@modules/organization-structure/companies/companies.service';
import { ApplicabilityService } from '@modules/organization-structure/companies/services/applicability.service';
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
    can_design_phase_one: boolean | null;
    validation_scope: string;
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
    private readonly companiesService: CompaniesService,
    private readonly applicabilityService: ApplicabilityService,
    private readonly evaluator: ResponsibleProfileEvaluatorService,
    private readonly evidenceService: EvidenceService,
    private readonly designationService: DesignationService,
  ) {}

  async getOverview(
    companyId: string,
    userId?: string,
  ): Promise<ResponsibleOverview> {
    const [company, profile, evidence] = await Promise.all([
      this.companiesService.findById(companyId),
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
    ]);
    const applicability = this.applicabilityService.calculate(
      company.employeeCount,
      company.riskClass,
    );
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
      applicability.applicable_standard_count,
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
        can_design_phase_one: evaluation.canDesignPhaseOne,
        validation_scope: evaluation.validationScope,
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
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId: userId,
      validityYear: new Date().getFullYear(),
      classification: evidenceType,
      sensitivity: EvidenceSensitivity.RESTRICTED,
      target: { type: EvidenceTargetType.RESPONSIBLE_SST, id: companyId },
      standardCodes: ['ART9-01'],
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
