import { ConflictException } from '@common/exceptions/conflict.exception';
import { ForbiddenException } from '@common/exceptions/forbidden.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { User } from '@modules/access-control/users/user.entity';
import { AnnualPlanActivity } from '@modules/compliance/annual-plan/entities/annual-plan-activity.entity';
import { AnnualPlan } from '@modules/compliance/annual-plan/entities/annual-plan.entity';
import {
  AnnualPlanStatus,
  PlanActivitySource,
  PlanActivityStatus,
} from '@modules/compliance/annual-plan/types/annual-plan.types';
import { EvidenceDocument } from '@modules/evidence/entities/evidence-document.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { LegalRepresentative } from '../legal-representative/entities/legal-representative.entity';
import {
  ConfigureManagementReviewAuthorityDto,
  RecordManagementReviewCommunicationDto,
  SaveManagementReviewDecisionDto,
  SaveManagementReviewSetupDto,
  SaveManagementReviewTopicDto,
} from './management-review.dto';
import { ManagementReviewAcceptance } from './entities/management-review-acceptance.entity';
import { ManagementReviewAuthority } from './entities/management-review-authority.entity';
import { ManagementReviewCommunication } from './entities/management-review-communication.entity';
import { ManagementReviewDecision } from './entities/management-review-decision.entity';
import { ManagementReviewTopic } from './entities/management-review-topic.entity';
import { ManagementReview } from './entities/management-review.entity';
import {
  MANAGEMENT_REVIEW_DECLARATION_TEXT,
  MANAGEMENT_REVIEW_DECLARATION_VERSION,
  MANAGEMENT_REVIEW_TOPICS,
  ManagementReviewStatus,
  evaluateManagementReview,
  validateManagementReviewForClosure,
} from './management-review.types';
import { ManagementReviewSnapshotService } from './services/management-review-snapshot.service';
import { ManagementReviewSourceService } from './services/management-review-source.service';

interface ClosingAuthority {
  userId: string;
  name: string;
  role: string;
  type: 'legal_representative' | 'delegated';
  designationEvidenceDocumentId: string | null;
}

@Injectable()
export class ManagementReviewService {
  constructor(
    @InjectRepository(ManagementReview)
    private readonly reviewRepository: Repository<ManagementReview>,
    @InjectRepository(ManagementReviewAuthority)
    private readonly authorityRepository: Repository<ManagementReviewAuthority>,
    @InjectRepository(EvidenceDocument)
    private readonly evidenceRepository: Repository<EvidenceDocument>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(LegalRepresentative)
    private readonly representativeRepository: Repository<LegalRepresentative>,
    private readonly dataSource: DataSource,
    private readonly snapshotService: ManagementReviewSnapshotService,
    private readonly sourceService: ManagementReviewSourceService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async overview(companyId: string, userId: string, requestedYear: number) {
    const year = this.validateYear(requestedYear);
    await this.requireArticleNine(companyId, year);
    const [review, representative, delegates, users, evidence, liveSources] =
      await Promise.all([
        this.reviewRepository.findOne({
          where: { companyId, year },
          relations: {
            topics: true,
            decisions: { annualPlanActivity: true },
            acceptances: { acceptingUser: true },
            communications: { evidenceDocument: true },
          },
        }),
        this.representativeRepository.findOne({
          where: { companyId },
          relations: { user: true },
        }),
        this.authorityRepository.find({
          where: { companyId },
          relations: { user: true, designationEvidenceDocument: true },
          order: { validUntil: 'DESC' },
        }),
        this.userRepository.find({
          where: { companyId, isActive: true },
          order: { firstName: 'ASC', lastName: 'ASC' },
        }),
        this.evidenceRepository.find({
          where: { companyId, validityYear: year },
          order: { updatedAt: 'DESC' },
        }),
        this.sourceService.capture(companyId, year),
      ]);

    const topics = review?.topics ?? [];
    const decisions = review?.decisions ?? [];
    const communications = review?.communications ?? [];
    const evaluation = evaluateManagementReview({
      status: review?.status ?? ManagementReviewStatus.DRAFT,
      topicCount: topics.length,
      decisionCount: decisions.length,
      projectedDecisionCount: decisions.filter(
        (item) => item.annualPlanActivityId,
      ).length,
      communications,
    });
    const latestAcceptance = review?.acceptances
      .slice()
      .sort(
        (left, right) => right.acceptedAt.getTime() - left.acceptedAt.getTime(),
      )[0];
    const authority = this.authorityView(userId, representative, delegates);
    const savedByKey = new Map(topics.map((item) => [item.topicKey, item]));

    return {
      year,
      review: review
        ? {
            id: review.id,
            review_date: review.reviewDate,
            current_version: review.currentVersion,
            status: review.status,
            participants: review.participants,
          }
        : null,
      workflow: {
        preparation: evaluation.preparation,
        next_action: evaluation.nextAction,
        committee_communicated: evaluation.committeeCommunicated,
        sst_responsible_communicated: evaluation.sstResponsibleCommunicated,
        completed_topics: topics.length,
        total_topics: MANAGEMENT_REVIEW_TOPICS.length,
        decision_count: decisions.length,
        projected_decision_count: decisions.filter(
          (item) => item.annualPlanActivityId,
        ).length,
      },
      topic_groups: groupTopics(
        MANAGEMENT_REVIEW_TOPICS.map((definition) => {
          const saved = savedByKey.get(definition.key);
          return {
            ...definition,
            suggested_sources: definition.suggestedSources,
            saved: saved
              ? {
                  status: saved.status,
                  conclusion: saved.conclusion,
                  source_references: saved.sourceReferences,
                }
              : null,
          };
        }),
      ),
      decisions: decisions
        .slice()
        .sort((left, right) => left.targetDate.localeCompare(right.targetDate))
        .map((decision) => ({
          id: decision.id,
          type: decision.type,
          title: decision.title,
          description: decision.description,
          responsible_name: decision.responsibleName,
          target_date: decision.targetDate,
          resources: decision.resources,
          annual_plan_activity_id: decision.annualPlanActivityId,
          annual_plan_activity_title:
            decision.annualPlanActivity?.title ?? null,
          target_plan_year: year + 1,
        })),
      source_snapshot: latestAcceptance?.snapshot.sourceSnapshot ?? liveSources,
      source_snapshot_state: latestAcceptance
        ? 'frozen_at_closure'
        : 'live_preview',
      authority,
      candidates: users.map((user) => ({
        id: user.id,
        name: `${user.firstName} ${user.lastName}`.trim(),
        email: user.email,
      })),
      evidence_documents: evidence
        .filter((document) => document.currentVersionId)
        .map((document) => ({
          id: document.id,
          label: evidenceLabel(document),
          classification: document.classification,
        })),
      communications: communications
        .slice()
        .sort((left, right) =>
          right.communicatedOn.localeCompare(left.communicatedOn),
        )
        .map((communication) => ({
          id: communication.id,
          communicated_on: communication.communicatedOn,
          medium: communication.medium,
          covers_committee: communication.coversCommittee,
          covers_sst_responsible: communication.coversSstResponsible,
          evidence_document_id: communication.evidenceDocumentId,
          evidence_label: evidenceLabel(communication.evidenceDocument),
        })),
      acceptance: latestAcceptance
        ? {
            accepted_at: latestAcceptance.acceptedAt,
            accepted_by:
              `${latestAcceptance.acceptingUser.firstName} ${latestAcceptance.acceptingUser.lastName}`.trim(),
            role: latestAcceptance.roleSnapshot,
            authority_type: latestAcceptance.authorityType,
            snapshot_hash: latestAcceptance.snapshotHash,
            version: latestAcceptance.version,
          }
        : null,
      declaration: MANAGEMENT_REVIEW_DECLARATION_TEXT,
      standard_context: { applicable_article: 9, standard_codes: ['ART9-21'] },
      validation_scope:
        'La revisión documenta el análisis de alta dirección; no declara automáticamente el cumplimiento del estándar.',
    };
  }

  async saveSetup(
    companyId: string,
    userId: string,
    year: number,
    dto: SaveManagementReviewSetupDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    if (!dto.reviewDate.startsWith(`${year}-`)) {
      throw validation(
        'review_date',
        'La fecha debe pertenecer a la vigencia seleccionada.',
      );
    }
    const participants = dto.participants.map((item) => ({
      name: item.name.trim(),
      role: item.role.trim(),
    }));
    await this.dataSource.transaction(async (manager) => {
      const reviews = manager.getRepository(ManagementReview);
      let review = await reviews.findOne({ where: { companyId, year } });
      if (review && review.status !== ManagementReviewStatus.DRAFT) {
        throw new ConflictException(
          'La revisión cerrada ya no admite cambios.',
        );
      }
      review ??= reviews.create({
        id: randomUUID(),
        companyId,
        year,
        currentVersion: 1,
        status: ManagementReviewStatus.DRAFT,
        createdBy: userId,
      });
      review.reviewDate = dto.reviewDate;
      review.participants = participants;
      review.updatedBy = userId;
      await reviews.save(review);
    });
    return this.overview(companyId, userId, year);
  }

  async saveTopic(
    companyId: string,
    userId: string,
    year: number,
    topicKey: string,
    dto: SaveManagementReviewTopicDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    if (!MANAGEMENT_REVIEW_TOPICS.some((topic) => topic.key === topicKey)) {
      throw new NotFoundException();
    }
    const review = await this.requireDraft(companyId, year);
    const topics = this.dataSource.getRepository(ManagementReviewTopic);
    const existing = await topics.findOne({
      where: { reviewId: review.id, topicKey },
    });
    await topics.save(
      topics.create({
        ...(existing ?? { id: randomUUID(), reviewId: review.id }),
        topicKey,
        status: dto.status,
        conclusion: dto.conclusion.trim(),
        sourceReferences: uniqueStrings(dto.sourceReferences),
        updatedBy: userId,
      }),
    );
    return this.overview(companyId, userId, year);
  }

  async saveDecision(
    companyId: string,
    userId: string,
    year: number,
    decisionId: string,
    dto: SaveManagementReviewDecisionDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const review = await this.requireDraft(companyId, year);
    if (!dto.targetDate.startsWith(`${year + 1}-`)) {
      throw validation(
        'target_date',
        `La fecha objetivo debe pertenecer al Plan Anual ${year + 1}.`,
      );
    }
    const decisions = this.dataSource.getRepository(ManagementReviewDecision);
    const existing = await decisions.findOne({
      where: { id: decisionId, reviewId: review.id },
    });
    await decisions.save(
      decisions.create({
        ...(existing ?? {
          id: decisionId,
          reviewId: review.id,
          annualPlanActivityId: null,
          createdBy: userId,
        }),
        type: dto.type,
        title: dto.title.trim(),
        description: dto.description.trim(),
        responsibleName: dto.responsibleName.trim(),
        targetDate: dto.targetDate,
        resources: dto.resources.trim(),
        updatedBy: userId,
      }),
    );
    return this.overview(companyId, userId, year);
  }

  async removeDecision(
    companyId: string,
    userId: string,
    year: number,
    decisionId: string,
  ) {
    const review = await this.requireDraft(companyId, this.validateYear(year));
    const result = await this.dataSource
      .getRepository(ManagementReviewDecision)
      .softDelete({ id: decisionId, reviewId: review.id });
    if (!result.affected) throw new NotFoundException();
    return this.overview(companyId, userId, year);
  }

  async configureAuthority(
    companyId: string,
    userId: string,
    year: number,
    dto: ConfigureManagementReviewAuthorityDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const representative = await this.representativeRepository.findOne({
      where: { companyId, userId },
      relations: { user: true },
    });
    if (!representative?.user.isActive) throw new ForbiddenException();
    if (dto.validUntil < dto.validFrom) {
      throw validation(
        'valid_until',
        'La vigencia final no puede ser anterior a la inicial.',
      );
    }
    const [delegate, evidence] = await Promise.all([
      this.userRepository.findOne({
        where: { id: dto.userId, companyId, isActive: true },
      }),
      this.requireEvidence(companyId, dto.designationEvidenceDocumentId),
    ]);
    if (!delegate)
      throw validation('user_id', 'La persona delegada no está disponible.');
    const repository = this.authorityRepository;
    await repository.save(
      repository.create({
        id: randomUUID(),
        companyId,
        userId: delegate.id,
        roleTitle: dto.roleTitle.trim(),
        validFrom: dto.validFrom,
        validUntil: dto.validUntil,
        designationEvidenceDocumentId: evidence.id,
        configuredBy: userId,
      }),
    );
    return this.overview(companyId, userId, year);
  }

  async close(companyId: string, userId: string, year: number) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const authority = await this.resolveClosingAuthority(companyId, userId);
    const sourceSnapshot = await this.sourceService.capture(companyId, year);
    await this.dataSource.transaction(async (manager) => {
      const reviews = manager.getRepository(ManagementReview);
      const review = await reviews.findOne({
        where: { companyId, year },
        lock: { mode: 'pessimistic_write', tables: ['management_reviews'] },
      });
      if (!review) throw new NotFoundException();
      if (review.status !== ManagementReviewStatus.DRAFT) return;
      const [topics, decisions] = await Promise.all([
        manager
          .getRepository(ManagementReviewTopic)
          .find({ where: { reviewId: review.id } }),
        manager
          .getRepository(ManagementReviewDecision)
          .find({ where: { reviewId: review.id } }),
      ]);
      const issues = validateManagementReviewForClosure(topics, decisions);
      if (issues.length) {
        throw new ValidationException(
          issues.map((message) => ({ field: 'review', message })),
        );
      }
      const capturedAt = new Date();
      const snapshot = this.snapshotService.build({
        reviewId: review.id,
        companyId,
        year,
        version: review.currentVersion,
        reviewDate: review.reviewDate,
        capturedAt: capturedAt.toISOString(),
        participants: review.participants,
        authority,
        topics: topics.map((topic) => ({
          topicKey: topic.topicKey,
          status: topic.status,
          conclusion: topic.conclusion,
          sourceReferences: topic.sourceReferences,
        })),
        decisions: decisions.map((decision) => ({
          id: decision.id,
          type: decision.type,
          title: decision.title,
          description: decision.description,
          responsibleName: decision.responsibleName,
          targetDate: decision.targetDate,
          resources: decision.resources,
        })),
        sourceSnapshot,
      });
      await manager.getRepository(ManagementReviewAcceptance).save({
        id: randomUUID(),
        reviewId: review.id,
        version: review.currentVersion,
        acceptedBy: userId,
        acceptedAt: capturedAt,
        authorityType: authority.type,
        roleSnapshot: authority.role,
        declarationVersion: MANAGEMENT_REVIEW_DECLARATION_VERSION,
        declarationText: MANAGEMENT_REVIEW_DECLARATION_TEXT,
        snapshot,
        snapshotHash: this.snapshotService.hash(snapshot),
      });
      await reviews.update(review.id, {
        status: ManagementReviewStatus.CLOSED_PENDING_COMMUNICATION,
        updatedBy: userId,
      });
    });
    return this.overview(companyId, userId, year);
  }

  async recordCommunication(
    companyId: string,
    userId: string,
    year: number,
    dto: RecordManagementReviewCommunicationDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    if (!dto.coversCommittee && !dto.coversSstResponsible) {
      throw validation(
        'audiences',
        'Selecciona al menos un destinatario de la comunicación.',
      );
    }
    const evidence = await this.requireEvidence(
      companyId,
      dto.evidenceDocumentId,
    );
    await this.dataSource.transaction(async (manager) => {
      const reviews = manager.getRepository(ManagementReview);
      const review = await reviews.findOne({
        where: { companyId, year },
        lock: { mode: 'pessimistic_write', tables: ['management_reviews'] },
      });
      if (!review || review.status === ManagementReviewStatus.DRAFT) {
        throw new ConflictException(
          'Cierra la revisión antes de comunicar sus resultados.',
        );
      }
      if (dto.communicatedOn < review.reviewDate) {
        throw validation(
          'communicated_on',
          'La comunicación debe realizarse después de la revisión.',
        );
      }
      const communications = manager.getRepository(
        ManagementReviewCommunication,
      );
      await communications.save({
        id: randomUUID(),
        reviewId: review.id,
        communicatedOn: dto.communicatedOn,
        medium: dto.medium.trim(),
        coversCommittee: dto.coversCommittee,
        coversSstResponsible: dto.coversSstResponsible,
        evidenceDocumentId: evidence.id,
        recordedBy: userId,
      });
      const all = await communications.find({ where: { reviewId: review.id } });
      if (
        all.some((item) => item.coversCommittee) &&
        all.some((item) => item.coversSstResponsible)
      ) {
        await reviews.update(review.id, {
          status: ManagementReviewStatus.COMPLETED,
          updatedBy: userId,
        });
      }
    });
    return this.overview(companyId, userId, year);
  }

  async projectDecision(
    companyId: string,
    userId: string,
    year: number,
    decisionId: string,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    await this.dataSource.transaction(async (manager) => {
      const decisionRepository = manager.getRepository(
        ManagementReviewDecision,
      );
      const decision = await decisionRepository.findOne({
        where: { id: decisionId, review: { companyId, year } },
        relations: { review: true },
      });
      if (!decision) throw new NotFoundException();
      if (decision.review.status === ManagementReviewStatus.DRAFT) {
        throw new ConflictException(
          'Cierra la revisión antes de proyectar sus decisiones.',
        );
      }
      if (decision.annualPlanActivityId) return;
      const targetYear = year + 1;
      const plans = manager.getRepository(AnnualPlan);
      let plan = await plans.findOne({
        where: { companyId, year: targetYear },
      });
      plan ??= await plans.save(
        plans.create({
          id: randomUUID(),
          companyId,
          year: targetYear,
          generalObjective: `Ejecutar las decisiones de mejora del SG-SST definidas para ${targetYear}.`,
          generalGoal:
            'Cumplir las actividades priorizadas por la alta dirección.',
          currentVersion: 1,
          status: AnnualPlanStatus.DRAFT,
          createdBy: userId,
          updatedBy: userId,
        }),
      );
      const activities = manager.getRepository(AnnualPlanActivity);
      const existing = await activities.findOne({
        where: {
          companyId,
          planId: plan.id,
          source: PlanActivitySource.MANAGEMENT_REVIEW_DECISION,
          sourceId: decision.id,
        },
      });
      const activity =
        existing ??
        (await activities.save(
          activities.create({
            id: randomUUID(),
            planId: plan.id,
            companyId,
            title: decision.title,
            objective: decision.description,
            goal: `Implementar la decisión ${decision.title}.`,
            responsibleEmployeeId: null,
            responsibleName: decision.responsibleName,
            resources: decision.resources,
            startDate: `${targetYear}-01-01`,
            dueDate: decision.targetDate,
            status: PlanActivityStatus.PLANNED,
            completionDate: null,
            source: PlanActivitySource.MANAGEMENT_REVIEW_DECISION,
            sourceId: decision.id,
            createdBy: userId,
            updatedBy: userId,
          }),
        ));
      await decisionRepository.update(decision.id, {
        annualPlanActivityId: activity.id,
        updatedBy: userId,
      });
    });
    return this.overview(companyId, userId, year);
  }

  private async requireDraft(companyId: string, year: number) {
    const review = await this.reviewRepository.findOne({
      where: { companyId, year },
    });
    if (!review) {
      throw validation(
        'review',
        'Inicia la revisión y confirma su fecha antes de continuar.',
      );
    }
    if (review.status !== ManagementReviewStatus.DRAFT) {
      throw new ConflictException('La revisión cerrada ya no admite cambios.');
    }
    return review;
  }

  private async resolveClosingAuthority(
    companyId: string,
    userId: string,
  ): Promise<ClosingAuthority> {
    const representative = await this.representativeRepository.findOne({
      where: { companyId },
      relations: { user: true },
    });
    if (representative?.userId === userId && representative.user.isActive) {
      return {
        userId,
        name: `${representative.user.firstName} ${representative.user.lastName}`.trim(),
        role: representative.jobTitle,
        type: 'legal_representative',
        designationEvidenceDocumentId: null,
      };
    }
    const today = new Date().toISOString().slice(0, 10);
    const delegate = await this.authorityRepository
      .createQueryBuilder('authority')
      .innerJoinAndSelect('authority.user', 'user')
      .where('authority.company_id = :companyId', { companyId })
      .andWhere('authority.user_id = :userId', { userId })
      .andWhere('authority.valid_from <= :today', { today })
      .andWhere('authority.valid_until >= :today', { today })
      .andWhere('user.is_active = true')
      .orderBy('authority.valid_until', 'DESC')
      .getOne();
    if (!delegate) throw new ForbiddenException();
    return {
      userId,
      name: `${delegate.user.firstName} ${delegate.user.lastName}`.trim(),
      role: delegate.roleTitle,
      type: 'delegated',
      designationEvidenceDocumentId: delegate.designationEvidenceDocumentId,
    };
  }

  private authorityView(
    userId: string,
    representative: LegalRepresentative | null,
    delegates: ManagementReviewAuthority[],
  ) {
    const today = new Date().toISOString().slice(0, 10);
    const activeDelegates = delegates.filter(
      (item) =>
        item.user.isActive &&
        item.validFrom <= today &&
        item.validUntil >= today,
    );
    return {
      can_close: Boolean(
        (representative?.userId === userId && representative.user.isActive) ||
        activeDelegates.some((item) => item.userId === userId),
      ),
      can_configure_delegate: Boolean(
        representative?.userId === userId && representative.user.isActive,
      ),
      representative: representative
        ? {
            user_id: representative.userId,
            name: `${representative.user.firstName} ${representative.user.lastName}`.trim(),
            role: representative.jobTitle,
            active: representative.user.isActive,
          }
        : null,
      delegates: delegates.map((item) => ({
        id: item.id,
        user_id: item.userId,
        name: `${item.user.firstName} ${item.user.lastName}`.trim(),
        role: item.roleTitle,
        valid_from: item.validFrom,
        valid_until: item.validUntil,
        evidence_document_id: item.designationEvidenceDocumentId,
        active: activeDelegates.some((active) => active.id === item.id),
      })),
    };
  }

  private async requireEvidence(companyId: string, documentId: string) {
    const document = await this.evidenceRepository.findOne({
      where: { id: documentId, companyId },
    });
    if (!document?.currentVersionId) {
      throw validation(
        'evidence_document_id',
        'El soporte seleccionado no tiene un archivo vigente.',
      );
    }
    return document;
  }

  private async requireArticleNine(
    companyId: string,
    year: number,
  ): Promise<void> {
    const article = await this.standardContext.resolveApplicableArticle(
      companyId,
      `${year}-01-01`,
    );
    if (article !== 9) {
      throw validation(
        'year',
        'La revisión de este módulo corresponde al Artículo 9.',
      );
    }
  }

  private validateYear(year: number): number {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw validation('year', 'La vigencia no es válida.');
    }
    return year;
  }
}

function validation(field: string, message: string): ValidationException {
  return new ValidationException([{ field, message }]);
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function groupTopics<T extends { group: string }>(topics: T[]) {
  const groups = new Map<string, T[]>();
  for (const topic of topics) {
    groups.set(topic.group, [...(groups.get(topic.group) ?? []), topic]);
  }
  return [...groups].map(([name, items]) => ({ name, topics: items }));
}

function evidenceLabel(document: EvidenceDocument): string {
  const metadata = document.metadata;
  const candidate =
    metadata['displayName'] ?? metadata['originalName'] ?? metadata['title'];
  return typeof candidate === 'string' && candidate.trim()
    ? candidate
    : document.classification;
}
