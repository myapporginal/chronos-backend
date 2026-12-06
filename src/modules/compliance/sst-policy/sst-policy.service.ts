import { ForbiddenException } from '@common/exceptions/forbidden.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { CopasstPeriod } from '@modules/compliance/copasst/entities/copasst-period.entity';
import { CopasstPeriodStatus } from '@modules/compliance/copasst/copasst.types';
import { EvidenceVersion } from '@modules/evidence/entities/evidence-version.entity';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  type EvidenceFile,
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkerType } from '@modules/organization-structure/employees/employee-affiliation';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, In, Repository } from 'typeorm';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { dateInColombia } from '../cycles/services/compliance-cycle-policy';
import { LegalRepresentative } from '../legal-representative/entities/legal-representative.entity';
import {
  CreatePolicyDisseminationDto,
  ReviewSstPolicyDto,
  SaveSstPolicyDraftDto,
} from './sst-policy.dto';
import { SstPolicyDissemination } from './entities/sst-policy-dissemination.entity';
import { SstPolicyPublicationAcceptance } from './entities/sst-policy-publication-acceptance.entity';
import { SstPolicyReview } from './entities/sst-policy-review.entity';
import { SstPolicyVersion } from './entities/sst-policy-version.entity';
import {
  DisseminationAudience,
  PolicyReviewOutcome,
  PolicySourceType,
  PolicyVersionStatus,
  SST_POLICY_DECLARATION_TEXT,
  SST_POLICY_DECLARATION_VERSION,
} from './sst-policy.types';
import {
  evaluatePolicyPreparation,
  validateDisseminationCoverage,
  validatePolicyDraft,
} from './services/sst-policy-policy';
import { SstPolicySnapshotService } from './services/sst-policy-snapshot.service';

@Injectable()
export class SstPolicyService {
  constructor(
    @InjectRepository(SstPolicyVersion)
    private readonly policyRepository: Repository<SstPolicyVersion>,
    @InjectRepository(SstPolicyDissemination)
    private readonly disseminationRepository: Repository<SstPolicyDissemination>,
    @InjectRepository(SstPolicyReview)
    private readonly reviewRepository: Repository<SstPolicyReview>,
    @InjectRepository(EvidenceVersion)
    private readonly evidenceVersionRepository: Repository<EvidenceVersion>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(CopasstPeriod)
    private readonly copasstRepository: Repository<CopasstPeriod>,
    @InjectRepository(LegalRepresentative)
    private readonly representativeRepository: Repository<LegalRepresentative>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
    private readonly snapshotService: SstPolicySnapshotService,
  ) {}

  async overview(companyId: string, userId: string, requestedYear?: number) {
    const year = this.validateYear(requestedYear ?? new Date().getFullYear());
    const applicableArticle = await this.requireArticleNine(companyId, year);
    const [versions, reviews, headcount, copasstPeriods, representative] =
      await Promise.all([
        this.policyRepository.find({
          where: { companyId },
          relations: {
            signedEvidenceVersion: true,
            acceptances: { acceptingUser: true },
          },
          order: { versionNumber: 'DESC' },
        }),
        this.reviewRepository.find({
          where: { companyId, year },
          relations: { reviewer: true },
          order: { createdAt: 'DESC' },
        }),
        this.workerHeadcount(companyId),
        this.copasstRepository.find({
          where: { companyId, status: CopasstPeriodStatus.FORMED },
          order: { termStartsOn: 'DESC' },
        }),
        this.representativeRepository.findOne({
          where: { companyId },
          relations: { user: true },
        }),
      ]);

    const working = versions.find((version) =>
      [
        PolicyVersionStatus.DRAFT,
        PolicyVersionStatus.PENDING_APPROVAL,
      ].includes(version.status),
    );
    const published = versions.find(
      (version) => version.status === PolicyVersionStatus.PUBLISHED,
    );
    const displayed = working ?? published ?? null;
    const campaigns = published
      ? await this.disseminationRepository.find({
          where: { companyId, policyVersionId: published.id },
          relations: { creator: true, copasstPeriod: true },
          order: { communicatedAt: 'DESC', createdAt: 'DESC' },
        })
      : [];
    const support = await this.supportByCampaign(companyId, campaigns);
    const copasstCovered = this.audienceCovered(
      campaigns,
      support,
      DisseminationAudience.COPASST_OR_VIGIA,
    );
    const organizationCovered = this.audienceCovered(
      campaigns,
      support,
      DisseminationAudience.ORGANIZATION,
    );
    const annualReview = published
      ? (reviews.find((review) => review.policyVersionId === published.id) ??
        null)
      : null;
    const annualReviewComplete = Boolean(
      published &&
      (dateInColombia(published.publishedAt ?? published.createdAt).startsWith(
        `${year}-`,
      ) ||
        annualReview),
    );
    const evaluation = evaluatePolicyPreparation({
      status: displayed?.status ?? null,
      copasstCovered,
      organizationCovered,
      annualReviewComplete,
    });

    return {
      year,
      company: {
        employee_target: headcount.employees,
        contractor_target: headcount.contractors,
      },
      working_version: working ? this.policyView(working) : null,
      published_version: published ? this.policyView(published) : null,
      history: versions
        .filter((version) => version.status === PolicyVersionStatus.SUPERSEDED)
        .map((version) => this.policyView(version)),
      workflow: {
        preparation: evaluation.preparation,
        stage: evaluation.workflow,
        next_action: evaluation.nextAction,
      },
      publication: {
        can_accept: Boolean(
          working?.status === PolicyVersionStatus.PENDING_APPROVAL &&
          representative?.user.isActive &&
          representative.userId === userId,
        ),
        representative_name: representative
          ? `${representative.user.firstName} ${representative.user.lastName}`.trim()
          : null,
        declaration: SST_POLICY_DECLARATION_TEXT,
      },
      dissemination: {
        copasst_covered: copasstCovered,
        organization_covered: organizationCovered,
        campaigns: campaigns.map((campaign) =>
          this.disseminationView(campaign, support.get(campaign.id) ?? []),
        ),
      },
      annual_review: {
        complete: annualReviewComplete,
        completed_by_publication: Boolean(
          published?.publishedAt &&
          dateInColombia(published.publishedAt).startsWith(`${year}-`),
        ),
        record: annualReview ? this.reviewView(annualReview) : null,
      },
      copasst_periods: copasstPeriods.map((period) => ({
        id: period.id,
        name: period.name,
        term_starts_on: period.termStartsOn,
        term_ends_on: period.termEndsOn,
      })),
      standard_context: {
        applicable_article: applicableArticle,
        standard_codes: ['ART9-07'],
      },
      validation_scope:
        'La preparación acredita el documento, su revisión y las campañas registradas; la autoevaluación del cumplimiento sigue siendo una decisión independiente.',
    };
  }

  async saveDraft(
    companyId: string,
    userId: string,
    year: number,
    dto: SaveSstPolicyDraftDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const errors = validatePolicyDraft(dto);
    if (errors.length > 0) throw new ValidationException(errors);
    if (dto.effectiveDate > dateInColombia(new Date())) {
      throw new ValidationException([
        {
          field: 'effective_date',
          message: 'La fecha de la política no puede ser futura.',
        },
      ]);
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(Company).findOneOrFail({
        where: { id: companyId },
        lock: { mode: 'pessimistic_write' },
      });
      const repository = manager.getRepository(SstPolicyVersion);
      let policy = await repository.findOne({
        where: {
          companyId,
          status: In([
            PolicyVersionStatus.DRAFT,
            PolicyVersionStatus.PENDING_APPROVAL,
          ]),
        },
        order: { versionNumber: 'DESC' },
      });
      if (!policy) {
        const latest = await repository.findOne({
          where: { companyId },
          order: { versionNumber: 'DESC' },
        });
        policy = repository.create({
          id: randomUUID(),
          companyId,
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          createdBy: userId,
        });
      }
      Object.assign(policy, {
        sourceType: dto.sourceType,
        title: dto.title.trim(),
        body:
          dto.sourceType === PolicySourceType.AUTHORED
            ? (dto.body?.trim() ?? null)
            : null,
        effectiveDate: dto.effectiveDate,
        companySpecificConfirmed: dto.companySpecificConfirmed,
        scopeConfirmed: dto.scopeConfirmed,
        hazardControlConfirmed: dto.hazardControlConfirmed,
        workerProtectionConfirmed: dto.workerProtectionConfirmed,
        legalComplianceConfirmed: dto.legalComplianceConfirmed,
        status: PolicyVersionStatus.DRAFT,
        signedDocumentId: null,
        signedEvidenceVersionId: null,
        publishedAt: null,
        publishedBy: null,
        updatedBy: userId,
      });
      await repository.save(policy);
    });
    return this.overview(companyId, userId, year);
  }

  async uploadSignedDocument(
    companyId: string,
    userId: string,
    year: number,
    file: EvidenceFile,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    if (file.mimetype !== 'application/pdf') {
      throw new ValidationException([
        {
          field: 'file',
          message: 'Adjunta la política final en formato PDF.',
        },
      ]);
    }
    const policy = await this.policyRepository.findOne({
      where: {
        companyId,
        status: In([
          PolicyVersionStatus.DRAFT,
          PolicyVersionStatus.PENDING_APPROVAL,
        ]),
      },
      order: { versionNumber: 'DESC' },
    });
    if (!policy) {
      throw new ValidationException([
        {
          field: 'policy',
          message: 'Guarda la política antes de adjuntar el PDF firmado.',
        },
      ]);
    }
    const errors = validatePolicyDraft(this.draftInput(policy));
    if (errors.length > 0) throw new ValidationException(errors);

    await this.evidenceService.saveDomainEvidence({
      documentId: policy.signedDocumentId ?? undefined,
      companyId,
      actorId: userId,
      validityYear: Number(policy.effectiveDate.slice(0, 4)),
      classification: 'signed_sst_policy',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: {
        type: EvidenceTargetType.SST_POLICY_VERSION,
        id: policy.id,
        contextKey: 'signed-policy',
      },
      standardCodes: ['ART9-07'],
      documentMetadata: { policy_version: policy.versionNumber },
      versionMetadata: { effective_date: policy.effectiveDate },
      file,
      withinTransaction: async (manager) => {
        const repository = manager.getRepository(SstPolicyVersion);
        const locked = await repository.findOneOrFail({
          where: { id: policy.id, companyId },
          lock: { mode: 'pessimistic_write' },
        });
        if (locked.status === PolicyVersionStatus.PUBLISHED) {
          throw new ValidationException([
            {
              field: 'policy',
              message: 'La versión publicada ya no admite cambios.',
            },
          ]);
        }
      },
      afterVersionSaved: async (manager, documentId, versionId) => {
        await manager.getRepository(SstPolicyVersion).update(
          { id: policy.id, companyId },
          {
            signedDocumentId: documentId,
            signedEvidenceVersionId: versionId,
            status: PolicyVersionStatus.PENDING_APPROVAL,
            updatedBy: userId,
          },
        );
      },
    });
    return this.overview(companyId, userId, year);
  }

  async publish(companyId: string, userId: string, year: number) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const representative = await this.representativeRepository.findOne({
      where: { companyId },
      relations: { user: true },
    });
    if (
      !representative ||
      !representative.user.isActive ||
      representative.userId !== userId
    ) {
      throw new ForbiddenException();
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(Company).findOneOrFail({
        where: { id: companyId },
        lock: { mode: 'pessimistic_write' },
      });
      const policies = manager.getRepository(SstPolicyVersion);
      const policy = await policies.findOne({
        where: { companyId, status: PolicyVersionStatus.PENDING_APPROVAL },
        order: { versionNumber: 'DESC' },
      });
      if (!policy?.signedEvidenceVersionId) {
        const alreadyPublished = await policies.exist({
          where: { companyId, status: PolicyVersionStatus.PUBLISHED },
        });
        if (alreadyPublished) return;
        throw new ValidationException([
          {
            field: 'file',
            message: 'Adjunta el PDF firmado antes de publicar.',
          },
        ]);
      }
      const evidence = await manager.getRepository(EvidenceVersion).findOne({
        where: {
          id: policy.signedEvidenceVersionId,
          documentId: policy.signedDocumentId!,
        },
      });
      if (!evidence) throw new NotFoundException();
      const snapshot = this.snapshotService.build(policy, evidence);
      await manager.getRepository(SstPolicyPublicationAcceptance).save({
        id: randomUUID(),
        companyId,
        policyVersionId: policy.id,
        representativeId: representative.id,
        acceptedBy: userId,
        acceptedAt: new Date(),
        roleSnapshot: representative.jobTitle,
        declarationVersion: SST_POLICY_DECLARATION_VERSION,
        declarationText: SST_POLICY_DECLARATION_TEXT,
        snapshot,
        snapshotHash: this.snapshotService.hash(snapshot),
      });
      await policies.update(
        { companyId, status: PolicyVersionStatus.PUBLISHED },
        { status: PolicyVersionStatus.SUPERSEDED, updatedBy: userId },
      );
      policy.status = PolicyVersionStatus.PUBLISHED;
      policy.publishedAt = new Date();
      policy.publishedBy = userId;
      policy.updatedBy = userId;
      await policies.save(policy);
    });
    return this.overview(companyId, userId, year);
  }

  async createDissemination(
    companyId: string,
    userId: string,
    year: number,
    dto: CreatePolicyDisseminationDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const errors = validateDisseminationCoverage(dto.audience, dto);
    if (errors.length > 0) throw new ValidationException(errors);
    const today = dateInColombia(new Date());
    if (dto.communicatedAt > today) {
      throw new ValidationException([
        {
          field: 'communicated_at',
          message: 'La divulgación no puede tener una fecha futura.',
        },
      ]);
    }
    const policy = await this.currentPublished(companyId);
    if (dto.communicatedAt < policy.effectiveDate) {
      throw new ValidationException([
        {
          field: 'communicated_at',
          message:
            'La divulgación no puede ser anterior a la fecha de la política.',
        },
      ]);
    }
    let copasstPeriodId: string | null = null;
    if (dto.audience === DisseminationAudience.COPASST_OR_VIGIA) {
      if (!dto.copasstPeriodId) {
        throw new ValidationException([
          {
            field: 'copasst_period_id',
            message: 'Selecciona el COPASST o Vigía comunicado.',
          },
        ]);
      }
      const period = await this.copasstRepository.findOne({
        where: {
          id: dto.copasstPeriodId,
          companyId,
          status: CopasstPeriodStatus.FORMED,
        },
      });
      if (!period) {
        throw new ValidationException([
          {
            field: 'copasst_period_id',
            message: 'El período COPASST no está disponible.',
          },
        ]);
      }
      copasstPeriodId = period.id;
    }
    await this.disseminationRepository.save({
      id: randomUUID(),
      companyId,
      policyVersionId: policy.id,
      audience: dto.audience,
      method: dto.method,
      communicatedAt: dto.communicatedAt,
      accessChannel: dto.accessChannel.trim(),
      employeeTarget: dto.employeeTarget,
      employeeReached: dto.employeeReached,
      contractorTarget: dto.contractorTarget,
      contractorReached: dto.contractorReached,
      copasstPeriodId,
      notes: dto.notes?.trim() || null,
      createdBy: userId,
    });
    return this.overview(companyId, userId, year);
  }

  async uploadDisseminationSupport(
    companyId: string,
    userId: string,
    year: number,
    disseminationId: string,
    file: EvidenceFile,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const campaign = await this.disseminationRepository.findOne({
      where: { id: disseminationId, companyId },
      relations: { policyVersion: true },
    });
    if (
      !campaign ||
      campaign.policyVersion.status !== PolicyVersionStatus.PUBLISHED
    ) {
      throw new NotFoundException();
    }
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId: userId,
      validityYear: year,
      classification: 'sst_policy_dissemination_support',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: {
        type: EvidenceTargetType.SST_POLICY_DISSEMINATION,
        id: campaign.id,
        contextKey: `${campaign.audience}:${campaign.communicatedAt}`,
      },
      standardCodes: ['ART9-07'],
      documentMetadata: { audience: campaign.audience },
      file,
    });
    return this.overview(companyId, userId, year);
  }

  async review(
    companyId: string,
    userId: string,
    year: number,
    dto: ReviewSstPolicyDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    if (!dto.reviewedAt.startsWith(`${year}-`)) {
      throw new ValidationException([
        {
          field: 'reviewed_at',
          message: 'La revisión debe pertenecer a la vigencia seleccionada.',
        },
      ]);
    }
    if (dto.reviewedAt > dateInColombia(new Date())) {
      throw new ValidationException([
        {
          field: 'reviewed_at',
          message: 'La revisión no puede tener una fecha futura.',
        },
      ]);
    }
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(Company).findOneOrFail({
        where: { id: companyId },
        lock: { mode: 'pessimistic_write' },
      });
      const policies = manager.getRepository(SstPolicyVersion);
      const policy = await policies.findOne({
        where: { companyId, status: PolicyVersionStatus.PUBLISHED },
      });
      if (!policy) {
        throw new ValidationException([
          {
            field: 'policy',
            message: 'Publica una política antes de registrar su revisión.',
          },
        ]);
      }
      const reviews = manager.getRepository(SstPolicyReview);
      if (await reviews.exist({ where: { companyId, year } })) {
        throw new ValidationException([
          {
            field: 'year',
            message: 'La revisión anual de esta vigencia ya está registrada.',
          },
        ]);
      }
      await reviews.save({
        id: randomUUID(),
        companyId,
        policyVersionId: policy.id,
        year,
        reviewedAt: dto.reviewedAt,
        outcome: dto.outcome,
        accessConfirmed: dto.accessConfirmed,
        notes: dto.notes?.trim() || null,
        reviewedBy: userId,
      });
      if (dto.outcome === PolicyReviewOutcome.UPDATE_REQUIRED) {
        const latest = await policies.findOne({
          where: { companyId },
          order: { versionNumber: 'DESC' },
        });
        await policies.save(
          policies.create({
            id: randomUUID(),
            companyId,
            versionNumber: (latest?.versionNumber ?? policy.versionNumber) + 1,
            sourceType: policy.sourceType,
            title: policy.title,
            body: policy.body,
            effectiveDate: dto.reviewedAt,
            companySpecificConfirmed: policy.companySpecificConfirmed,
            scopeConfirmed: policy.scopeConfirmed,
            hazardControlConfirmed: policy.hazardControlConfirmed,
            workerProtectionConfirmed: policy.workerProtectionConfirmed,
            legalComplianceConfirmed: policy.legalComplianceConfirmed,
            status: PolicyVersionStatus.DRAFT,
            signedDocumentId: null,
            signedEvidenceVersionId: null,
            publishedAt: null,
            publishedBy: null,
            createdBy: userId,
            updatedBy: userId,
          }),
        );
      }
    });
    return this.overview(companyId, userId, year);
  }

  async downloadEvidence(companyId: string, userId: string, versionId: string) {
    const version = await this.evidenceVersionRepository.findOne({
      where: { id: versionId, document: { companyId } },
      relations: { document: { links: true } },
    });
    const allowed = version?.document.links.some((link) =>
      [
        EvidenceTargetType.SST_POLICY_VERSION,
        EvidenceTargetType.SST_POLICY_DISSEMINATION,
      ].includes(link.targetType),
    );
    if (!version || !allowed) throw new NotFoundException();
    return this.evidenceService.downloadVersion(companyId, userId, versionId);
  }

  private policyView(policy: SstPolicyVersion) {
    const latestAcceptance = policy.acceptances
      ?.slice()
      .sort(
        (left, right) => right.acceptedAt.getTime() - left.acceptedAt.getTime(),
      )[0];
    return {
      id: policy.id,
      version: policy.versionNumber,
      source_type: policy.sourceType,
      title: policy.title,
      body: policy.body,
      effective_date: policy.effectiveDate,
      status: policy.status,
      confirmations: {
        company_specific: policy.companySpecificConfirmed,
        scope: policy.scopeConfirmed,
        hazard_control: policy.hazardControlConfirmed,
        worker_protection: policy.workerProtectionConfirmed,
        legal_compliance: policy.legalComplianceConfirmed,
      },
      signed_document: policy.signedEvidenceVersion
        ? {
            document_id: policy.signedDocumentId,
            evidence_version_id: policy.signedEvidenceVersion.id,
            original_name: policy.signedEvidenceVersion.originalName,
            content_hash: policy.signedEvidenceVersion.contentHash,
            uploaded_at: policy.signedEvidenceVersion.createdAt,
          }
        : null,
      published_at: policy.publishedAt,
      acceptance: latestAcceptance
        ? {
            accepted_at: latestAcceptance.acceptedAt,
            accepted_by:
              `${latestAcceptance.acceptingUser.firstName} ${latestAcceptance.acceptingUser.lastName}`.trim(),
            role: latestAcceptance.roleSnapshot,
            snapshot_hash: latestAcceptance.snapshotHash,
          }
        : null,
    };
  }

  private disseminationView(
    campaign: SstPolicyDissemination,
    support: Array<{
      id: string;
      originalName: string;
      uploadedAt: Date;
      isCurrent: boolean;
    }>,
  ) {
    return {
      id: campaign.id,
      audience: campaign.audience,
      method: campaign.method,
      communicated_at: campaign.communicatedAt,
      access_channel: campaign.accessChannel,
      employee_target: campaign.employeeTarget,
      employee_reached: campaign.employeeReached,
      contractor_target: campaign.contractorTarget,
      contractor_reached: campaign.contractorReached,
      copasst_period_id: campaign.copasstPeriodId,
      copasst_period_name: campaign.copasstPeriod?.name ?? null,
      notes: campaign.notes,
      created_by:
        `${campaign.creator.firstName} ${campaign.creator.lastName}`.trim(),
      support: support.map((item) => ({
        id: item.id,
        original_name: item.originalName,
        uploaded_at: item.uploadedAt,
        is_current: item.isCurrent,
      })),
      complete:
        this.campaignCoverageComplete(campaign) &&
        support.some((item) => item.isCurrent),
    };
  }

  private reviewView(review: SstPolicyReview) {
    return {
      id: review.id,
      policy_version_id: review.policyVersionId,
      year: review.year,
      reviewed_at: review.reviewedAt,
      outcome: review.outcome,
      access_confirmed: review.accessConfirmed,
      notes: review.notes,
      reviewed_by:
        `${review.reviewer.firstName} ${review.reviewer.lastName}`.trim(),
    };
  }

  private draftInput(policy: SstPolicyVersion) {
    return {
      sourceType: policy.sourceType,
      title: policy.title,
      body: policy.body,
      effectiveDate: policy.effectiveDate,
      companySpecificConfirmed: policy.companySpecificConfirmed,
      scopeConfirmed: policy.scopeConfirmed,
      hazardControlConfirmed: policy.hazardControlConfirmed,
      workerProtectionConfirmed: policy.workerProtectionConfirmed,
      legalComplianceConfirmed: policy.legalComplianceConfirmed,
    };
  }

  private async currentPublished(companyId: string): Promise<SstPolicyVersion> {
    const policy = await this.policyRepository.findOne({
      where: { companyId, status: PolicyVersionStatus.PUBLISHED },
    });
    if (!policy) {
      throw new ValidationException([
        {
          field: 'policy',
          message: 'Publica una política antes de registrar su divulgación.',
        },
      ]);
    }
    return policy;
  }

  private async workerHeadcount(companyId: string) {
    const [employees, contractors] = await Promise.all([
      this.employeeRepository.count({
        where: {
          isActive: true,
          workerType: WorkerType.EMPLOYEE,
          workCenter: { companyId },
        },
      }),
      this.employeeRepository.count({
        where: {
          isActive: true,
          workerType: WorkerType.CONTRACTOR,
          workCenter: { companyId },
        },
      }),
    ]);
    return { employees, contractors };
  }

  private async supportByCampaign(
    companyId: string,
    campaigns: SstPolicyDissemination[],
  ) {
    const evidence = await this.evidenceService.listDomainEvidence(
      companyId,
      EvidenceTargetType.SST_POLICY_DISSEMINATION,
      campaigns.map((campaign) => campaign.id),
    );
    const support = new Map<string, typeof evidence>();
    for (const item of evidence) {
      support.set(item.targetId, [...(support.get(item.targetId) ?? []), item]);
    }
    return support;
  }

  private audienceCovered(
    campaigns: SstPolicyDissemination[],
    support: Map<string, Array<{ targetId: string; isCurrent: boolean }>>,
    audience: DisseminationAudience,
  ): boolean {
    return campaigns.some(
      (campaign) =>
        campaign.audience === audience &&
        this.campaignCoverageComplete(campaign) &&
        support.get(campaign.id)?.some((item) => item.isCurrent),
    );
  }

  private campaignCoverageComplete(campaign: SstPolicyDissemination): boolean {
    const target = campaign.employeeTarget + campaign.contractorTarget;
    return (
      target > 0 &&
      campaign.employeeReached === campaign.employeeTarget &&
      campaign.contractorReached === campaign.contractorTarget
    );
  }

  private async requireArticleNine(companyId: string, year: number) {
    const article = await this.standardContext.resolveApplicableArticle(
      companyId,
      `${year}-01-01`,
    );
    if (article !== 9) {
      throw new ValidationException([
        {
          field: 'year',
          message: 'La política de este módulo corresponde al Artículo 9.',
        },
      ]);
    }
    return article;
  }

  private validateYear(year: number): number {
    const currentYear = new Date().getFullYear();
    if (!Number.isInteger(year) || year < 2000 || year > currentYear + 1) {
      throw new ValidationException([
        {
          field: 'year',
          message: 'Selecciona una vigencia válida hasta el siguiente año.',
        },
      ]);
    }
    return year;
  }
}
