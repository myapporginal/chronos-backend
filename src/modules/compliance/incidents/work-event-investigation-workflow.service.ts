import { ConflictException } from '@common/exceptions/conflict.exception';
import { ForbiddenException } from '@common/exceptions/forbidden.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { User } from '@modules/access-control/users/user.entity';
import { LegalRepresentative } from '@modules/compliance/legal-representative/entities/legal-representative.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, In, Repository } from 'typeorm';
import {
  AcceptInvestigationAsRepresentativeDto,
  InvestigationReviewDecision,
  ReviewInvestigationDto,
} from './dtos/investigation-workflow.dto';
import { InvestigationAcceptance } from './entities/investigation-acceptance.entity';
import { InvestigationAction } from './entities/investigation-action.entity';
import { InvestigationCause } from './entities/investigation-cause.entity';
import { InvestigationReview } from './entities/investigation-review.entity';
import { InvestigationTeamParticipant } from './entities/investigation-team-participant.entity';
import { InvestigationTransition } from './entities/investigation-transition.entity';
import { WorkEventInvestigation } from './entities/work-event-investigation.entity';
import { WorkEvent } from './entities/work-event.entity';
import { evaluateInvestigationAnalysis } from './services/investigation-analysis-policy';
import { InvestigationAcceptanceTokenService } from './services/investigation-acceptance-token.service';
import { InvestigationSnapshotService } from './services/investigation-snapshot.service';
import { evaluateInvestigationTeam } from './services/investigation-team-policy';
import {
  evaluateInvestigationClosure,
  evaluateInvestigationSubmission,
} from './services/investigation-workflow-policy';
import {
  InvestigationAcceptanceKind,
  InvestigationReviewStatus,
  InvestigationStatus,
} from './types/work-event.types';

export const INVESTIGATION_ACCEPTANCE_DECLARATION_VERSION =
  'investigation-acceptance-v1';
export const INVESTIGATION_ACCEPTANCE_DECLARATION =
  'Confirmo que revisé el expediente identificado por su hash y acepto que esta constancia quede vinculada a esa versión.';

@Injectable()
export class WorkEventInvestigationWorkflowService {
  constructor(
    @InjectRepository(InvestigationAcceptance)
    private readonly acceptanceRepository: Repository<InvestigationAcceptance>,
    @InjectRepository(LegalRepresentative)
    private readonly representativeRepository: Repository<LegalRepresentative>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly snapshotService: InvestigationSnapshotService,
    private readonly tokenService: InvestigationAcceptanceTokenService,
  ) {}

  async submit(companyId: string, actorId: string, eventId: string) {
    return this.dataSource.transaction(async (manager) => {
      const event = await manager.getRepository(WorkEvent).findOne({
        where: { id: eventId, companyId },
      });
      if (!event) throw new NotFoundException();
      const investigations = manager.getRepository(WorkEventInvestigation);
      const investigation = await investigations.findOne({
        where: { eventId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!investigation) throw new NotFoundException();
      this.assertStatus(investigation, InvestigationStatus.DRAFT);

      const participants = await manager
        .getRepository(InvestigationTeamParticipant)
        .find({ where: { investigationId: investigation.id } });
      const causes = await manager
        .getRepository(InvestigationCause)
        .find({ where: { investigationId: investigation.id } });
      const actions = await manager.getRepository(InvestigationAction).find({
        where: { investigationId: investigation.id },
        relations: { causes: true },
      });
      const team = evaluateInvestigationTeam(
        event.type,
        event.accidentSeverity,
        participants,
      );
      const analysis = evaluateInvestigationAnalysis({
        factualNarrative: investigation.factualNarrative,
        conclusions: investigation.conclusions,
        causes,
        actions: actions.map((action) => ({
          causeIds: action.causes.map((cause) => cause.id),
        })),
      });
      const readiness = evaluateInvestigationSubmission({
        teamReady: team.readyForClosure,
        analysisReady: analysis.readyForReview,
      });
      if (!readiness.ready) throw new ValidationException(readiness.issues);

      const reviews = manager.getRepository(InvestigationReview);
      const previous = await reviews.findOne({
        where: { investigationId: investigation.id },
        order: { sequence: 'DESC' },
      });
      const snapshot = this.snapshotService.build(
        event,
        investigation,
        participants,
        causes,
        actions,
      );
      const review = await reviews.save(
        reviews.create({
          id: randomUUID(),
          companyId,
          investigationId: investigation.id,
          sequence: (previous?.sequence ?? 0) + 1,
          status: InvestigationReviewStatus.PENDING,
          teamVersion: investigation.teamVersion,
          analysisVersion: investigation.analysisVersion,
          snapshot,
          snapshotHash: this.snapshotService.hash(snapshot),
          submittedBy: actorId,
          submittedAt: new Date(),
          reviewedBy: null,
          reviewedAt: null,
          reviewNotes: null,
          closedBy: null,
          closedAt: null,
        }),
      );
      const acceptances = manager.getRepository(InvestigationAcceptance);
      await acceptances.save(
        participants.map((participant) =>
          acceptances.create({
            id: randomUUID(),
            reviewId: review.id,
            participantId: participant.id,
            kind: InvestigationAcceptanceKind.INVESTIGATOR,
            fullName: participant.fullName,
            roleTitle: participant.roleTitle,
            delegationReference: null,
            acceptedBy: null,
            acceptedAt: null,
            declarationVersion: INVESTIGATION_ACCEPTANCE_DECLARATION_VERSION,
            declarationText: INVESTIGATION_ACCEPTANCE_DECLARATION,
            tokenHash: null,
            tokenExpiresAt: null,
            tokenUsedAt: null,
            createdBy: actorId,
          }),
        ),
      );
      await this.recordTransition(
        manager,
        investigation,
        InvestigationStatus.IN_REVIEW,
        actorId,
        null,
      );
      investigation.status = InvestigationStatus.IN_REVIEW;
      investigation.updatedBy = actorId;
      await investigations.save(investigation);
      return this.reviewView(review, []);
    });
  }

  async review(
    companyId: string,
    actorId: string,
    eventId: string,
    reviewId: string,
    dto: ReviewInvestigationDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const investigations = manager.getRepository(WorkEventInvestigation);
      const investigation = await investigations.findOne({
        where: { eventId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!investigation) throw new NotFoundException();
      this.assertStatus(investigation, InvestigationStatus.IN_REVIEW);
      const reviews = manager.getRepository(InvestigationReview);
      const review = await reviews.findOne({
        where: {
          id: reviewId,
          companyId,
          investigationId: investigation.id,
          status: InvestigationReviewStatus.PENDING,
        },
      });
      if (!review) throw new NotFoundException();
      const notes = dto.notes?.trim() || null;
      if (dto.decision === InvestigationReviewDecision.RETURN && !notes) {
        throw new ValidationException([
          {
            field: 'notes',
            message:
              'Explica qué debe corregirse antes de devolver el expediente.',
          },
        ]);
      }
      review.reviewedBy = actorId;
      review.reviewedAt = new Date();
      review.reviewNotes = notes;
      if (dto.decision === InvestigationReviewDecision.APPROVE) {
        review.status = InvestigationReviewStatus.APPROVED;
      } else {
        review.status = InvestigationReviewStatus.CHANGES_REQUESTED;
        await this.recordTransition(
          manager,
          investigation,
          InvestigationStatus.DRAFT,
          actorId,
          notes,
        );
        investigation.status = InvestigationStatus.DRAFT;
        investigation.updatedBy = actorId;
        await investigations.save(investigation);
      }
      await reviews.save(review);
      const acceptances = await manager
        .getRepository(InvestigationAcceptance)
        .find({ where: { reviewId: review.id } });
      return this.reviewView(review, acceptances);
    });
  }

  async createParticipantLink(
    companyId: string,
    actorId: string,
    eventId: string,
    reviewId: string,
    acceptanceId: string,
  ) {
    const review = await this.findApprovedReview(companyId, eventId, reviewId);
    const acceptance = await this.acceptanceRepository.findOne({
      where: {
        id: acceptanceId,
        reviewId: review.id,
        kind: InvestigationAcceptanceKind.INVESTIGATOR,
      },
    });
    if (!acceptance) throw new NotFoundException();
    if (acceptance.acceptedAt) {
      throw new ConflictException(
        'Esta persona ya aceptó la versión revisada.',
      );
    }
    const generated = this.tokenService.generate();
    Object.assign(acceptance, {
      tokenHash: generated.tokenHash,
      tokenExpiresAt: generated.expiresAt,
      tokenUsedAt: null,
      createdBy: actorId,
    });
    await this.acceptanceRepository.save(acceptance);
    return {
      token: generated.token,
      expires_at: generated.expiresAt,
      acceptance: this.acceptanceView(acceptance),
    };
  }

  async acceptAsRepresentative(
    companyId: string,
    actorId: string,
    eventId: string,
    reviewId: string,
    dto: AcceptInvestigationAsRepresentativeDto,
  ) {
    const review = await this.findApprovedReview(companyId, eventId, reviewId);
    const signerKind = dto.signerKind as InvestigationAcceptanceKind;
    if (signerKind === InvestigationAcceptanceKind.INVESTIGATOR) {
      throw new ValidationException([
        {
          field: 'signer_kind',
          message: 'Selecciona representante legal o delegado.',
        },
      ]);
    }
    if (signerKind === InvestigationAcceptanceKind.LEGAL_REPRESENTATIVE) {
      const representative = await this.representativeRepository.findOne({
        where: { companyId, userId: actorId },
      });
      if (!representative) throw new ForbiddenException();
    }
    const delegationReference = dto.delegationReference?.trim() || null;
    if (
      signerKind === InvestigationAcceptanceKind.DELEGATE &&
      !delegationReference
    ) {
      throw new ValidationException([
        {
          field: 'delegation_reference',
          message: 'Indica la referencia del documento o acto de delegación.',
        },
      ]);
    }
    const user = await this.userRepository.findOne({
      where: { id: actorId, companyId },
    });
    if (!user) throw new ForbiddenException();
    const existing = await this.acceptanceRepository.findOne({
      where: {
        reviewId: review.id,
        kind: In([
          InvestigationAcceptanceKind.LEGAL_REPRESENTATIVE,
          InvestigationAcceptanceKind.DELEGATE,
        ]),
      },
    });
    const acceptance =
      existing ?? this.acceptanceRepository.create({ id: randomUUID() });
    Object.assign(acceptance, {
      reviewId: review.id,
      participantId: null,
      kind: signerKind,
      fullName: `${user.firstName} ${user.lastName}`.trim(),
      roleTitle:
        signerKind === InvestigationAcceptanceKind.LEGAL_REPRESENTATIVE
          ? 'Representante legal'
          : 'Delegado del representante legal',
      delegationReference,
      acceptedBy: actorId,
      acceptedAt: new Date(),
      declarationVersion: INVESTIGATION_ACCEPTANCE_DECLARATION_VERSION,
      declarationText: INVESTIGATION_ACCEPTANCE_DECLARATION,
      tokenHash: null,
      tokenExpiresAt: null,
      tokenUsedAt: null,
      createdBy: actorId,
    });
    return this.acceptanceView(
      await this.acceptanceRepository.save(acceptance),
    );
  }

  async previewPublic(token: string) {
    const acceptance = await this.findPublicAcceptance(token);
    this.assertPublicAcceptanceUsable(acceptance);
    return {
      participant: {
        full_name: acceptance.fullName,
        role_title: acceptance.roleTitle,
      },
      review: {
        sequence: acceptance.review.sequence,
        snapshot_hash: acceptance.review.snapshotHash,
        submitted_at: acceptance.review.submittedAt,
        event_type: acceptance.review.snapshot.event['type'],
        event_date:
          acceptance.review.snapshot.event['occurred_on'] ??
          acceptance.review.snapshot.event['diagnosis_received_on'],
      },
      declaration: INVESTIGATION_ACCEPTANCE_DECLARATION,
    };
  }

  async confirmPublic(token: string) {
    return this.dataSource.transaction(async (manager) => {
      const acceptances = manager.getRepository(InvestigationAcceptance);
      if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException();
      const acceptance = await acceptances.findOne({
        where: { tokenHash: this.tokenService.hash(token) },
        relations: { review: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!acceptance) throw new NotFoundException();
      this.assertPublicAcceptanceUsable(acceptance);
      const acceptedAt = new Date();
      acceptance.acceptedAt = acceptedAt;
      acceptance.tokenUsedAt = acceptedAt;
      await acceptances.save(acceptance);
      return this.acceptanceView(acceptance);
    });
  }

  async close(
    companyId: string,
    actorId: string,
    eventId: string,
    reviewId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const investigations = manager.getRepository(WorkEventInvestigation);
      const investigation = await investigations.findOne({
        where: { eventId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!investigation) throw new NotFoundException();
      this.assertStatus(investigation, InvestigationStatus.IN_REVIEW);
      const reviews = manager.getRepository(InvestigationReview);
      const review = await reviews.findOne({
        where: {
          id: reviewId,
          companyId,
          investigationId: investigation.id,
          status: InvestigationReviewStatus.APPROVED,
        },
        relations: { acceptances: true },
      });
      if (!review) throw new NotFoundException();
      const investigators = review.acceptances.filter(
        (acceptance) =>
          acceptance.kind === InvestigationAcceptanceKind.INVESTIGATOR,
      );
      const representative = review.acceptances.find((acceptance) =>
        [
          InvestigationAcceptanceKind.LEGAL_REPRESENTATIVE,
          InvestigationAcceptanceKind.DELEGATE,
        ].includes(acceptance.kind),
      );
      const readiness = evaluateInvestigationClosure({
        technicallyApproved: true,
        participantAcceptances: investigators.map((acceptance) =>
          Boolean(acceptance.acceptedAt),
        ),
        representativeAccepted: Boolean(representative?.acceptedAt),
        snapshotIsCurrent:
          review.teamVersion === investigation.teamVersion &&
          review.analysisVersion === investigation.analysisVersion &&
          review.snapshot.investigation.revision === investigation.revision,
      });
      if (!readiness.ready) throw new ValidationException(readiness.issues);
      const closedAt = new Date();
      review.status = InvestigationReviewStatus.CLOSED;
      review.closedAt = closedAt;
      review.closedBy = actorId;
      await reviews.save(review);
      await this.recordTransition(
        manager,
        investigation,
        InvestigationStatus.CLOSED,
        actorId,
        null,
      );
      investigation.status = InvestigationStatus.CLOSED;
      investigation.closedAt = closedAt;
      investigation.closedBy = actorId;
      investigation.updatedBy = actorId;
      await investigations.save(investigation);
      return this.reviewView(review, review.acceptances);
    });
  }

  async reopen(
    companyId: string,
    actorId: string,
    eventId: string,
    reason: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const investigations = manager.getRepository(WorkEventInvestigation);
      const investigation = await investigations.findOne({
        where: { eventId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!investigation) throw new NotFoundException();
      this.assertStatus(investigation, InvestigationStatus.CLOSED);
      investigation.revision += 1;
      await this.recordTransition(
        manager,
        investigation,
        InvestigationStatus.DRAFT,
        actorId,
        reason.trim(),
      );
      investigation.status = InvestigationStatus.DRAFT;
      investigation.closedAt = null;
      investigation.closedBy = null;
      investigation.updatedBy = actorId;
      await investigations.save(investigation);
      return {
        id: investigation.id,
        status: investigation.status,
        revision: investigation.revision,
      };
    });
  }

  private async findApprovedReview(
    companyId: string,
    eventId: string,
    reviewId: string,
  ): Promise<InvestigationReview> {
    const review = await this.dataSource
      .getRepository(InvestigationReview)
      .findOne({
        where: {
          id: reviewId,
          companyId,
          status: InvestigationReviewStatus.APPROVED,
          investigation: { eventId, companyId },
        },
      });
    if (!review) throw new NotFoundException();
    return review;
  }

  private async findPublicAcceptance(
    token: string,
  ): Promise<InvestigationAcceptance> {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException();
    const acceptance = await this.acceptanceRepository.findOne({
      where: { tokenHash: this.tokenService.hash(token) },
      relations: { review: true },
    });
    if (!acceptance) throw new NotFoundException();
    return acceptance;
  }

  private assertPublicAcceptanceUsable(
    acceptance: InvestigationAcceptance,
  ): void {
    if (
      acceptance.kind !== InvestigationAcceptanceKind.INVESTIGATOR ||
      acceptance.review.status !== InvestigationReviewStatus.APPROVED ||
      !this.tokenService.isUsable(
        acceptance.tokenExpiresAt,
        acceptance.tokenUsedAt,
      )
    ) {
      throw new ValidationException([
        {
          field: 'token',
          message: 'El enlace venció, fue usado o ya no está vigente.',
        },
      ]);
    }
  }

  private assertStatus(
    investigation: WorkEventInvestigation,
    expected: InvestigationStatus,
  ): void {
    if (investigation.status !== expected) {
      throw new ConflictException(
        `La investigación debe estar en estado ${expected} para realizar esta acción.`,
      );
    }
  }

  private async recordTransition(
    manager: import('typeorm').EntityManager,
    investigation: WorkEventInvestigation,
    toStatus: InvestigationStatus,
    actorId: string,
    reason: string | null,
  ): Promise<void> {
    const transitions = manager.getRepository(InvestigationTransition);
    await transitions.save(
      transitions.create({
        id: randomUUID(),
        investigationId: investigation.id,
        fromStatus: investigation.status,
        toStatus,
        revision: investigation.revision,
        reason,
        actorId,
      }),
    );
  }

  private reviewView(
    review: InvestigationReview,
    acceptances: InvestigationAcceptance[],
  ) {
    return {
      id: review.id,
      sequence: review.sequence,
      status: review.status,
      snapshot_hash: review.snapshotHash,
      team_version: review.teamVersion,
      analysis_version: review.analysisVersion,
      submitted_at: review.submittedAt,
      reviewed_at: review.reviewedAt,
      review_notes: review.reviewNotes,
      closed_at: review.closedAt,
      acceptances: acceptances.map((acceptance) =>
        this.acceptanceView(acceptance),
      ),
    };
  }

  private acceptanceView(acceptance: InvestigationAcceptance) {
    return {
      id: acceptance.id,
      kind: acceptance.kind,
      participant_id: acceptance.participantId,
      full_name: acceptance.fullName,
      role_title: acceptance.roleTitle,
      delegation_reference: acceptance.delegationReference,
      accepted_at: acceptance.acceptedAt,
      link_expires_at: acceptance.tokenUsedAt
        ? null
        : acceptance.tokenExpiresAt,
    };
  }
}
