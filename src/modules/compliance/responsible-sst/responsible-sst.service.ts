import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { CompaniesService } from '@modules/organization-structure/companies/companies.service';
import { ApplicabilityService } from '@modules/organization-structure/companies/services/applicability.service';
import { UpdateResponsibleDto } from './dtos/update-responsible.dto';
import { ResponsibleEvidence } from './entities/responsible-evidence.entity';
import { SstResponsible } from './entities/sst-responsible.entity';
import { ResponsibleProfileEvaluatorService } from './services/responsible-profile-evaluator.service';
import { EvidenceType } from './types/responsible-sst.types';
import { PrivateStoragePort } from '../storage/private-storage.port';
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
    @InjectRepository(ResponsibleEvidence)
    private readonly evidenceRepository: Repository<ResponsibleEvidence>,
    private readonly companiesService: CompaniesService,
    private readonly applicabilityService: ApplicabilityService,
    private readonly evaluator: ResponsibleProfileEvaluatorService,
    private readonly storage: PrivateStoragePort,
    private readonly designationService: DesignationService,
  ) {}

  async getOverview(
    companyId: string,
    userId?: string,
  ): Promise<ResponsibleOverview> {
    const [company, profile, evidence] = await Promise.all([
      this.companiesService.findById(companyId),
      this.responsibleRepository.findOne({ where: { companyId } }),
      this.evidenceRepository.find({
        where: { companyId },
        order: { evidenceType: 'ASC', version: 'DESC' },
      }),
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
      .map((item) => item.evidenceType);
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
        evidence_type: item.evidenceType,
        original_name: item.originalName,
        mime_type: item.mimeType,
        size_bytes: item.sizeBytes,
        version: item.version,
        is_current: item.isCurrent,
        created_at: item.createdAt,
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
    const extension = this.extensionFor(file.mimetype);
    const stored = await this.storage.save({
      tenantId: companyId,
      extension,
      content: file.buffer,
    });

    try {
      await this.evidenceRepository.manager.transaction(async (manager) => {
        const repository = manager.getRepository(ResponsibleEvidence);
        const latest = await repository.findOne({
          where: { companyId, evidenceType },
          order: { version: 'DESC' },
        });

        await repository.update(
          { companyId, evidenceType, isCurrent: true },
          { isCurrent: false },
        );

        await repository.save(
          repository.create({
            id: randomUUID(),
            companyId,
            evidenceType,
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

    return this.getOverview(companyId, userId);
  }

  async downloadEvidence(
    companyId: string,
    evidenceId: string,
  ): Promise<{ evidence: ResponsibleEvidence; content: Buffer }> {
    const evidence = await this.evidenceRepository.findOne({
      where: { id: evidenceId, companyId },
    });
    if (!evidence) {
      throw new NotFoundException([
        { field: 'evidence_id', message: 'La evidencia no fue encontrada.' },
      ]);
    }

    return {
      evidence,
      content: await this.storage.read(evidence.storageKey),
    };
  }

  private extensionFor(mimeType: string): string {
    const extensions: Record<string, string> = {
      'application/pdf': 'pdf',
      'image/jpeg': 'jpg',
      'image/png': 'png',
    };
    return extensions[mimeType] ?? 'bin';
  }
}
