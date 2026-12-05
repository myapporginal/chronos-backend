import { ConflictException } from '@common/exceptions/conflict.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { User } from '@modules/access-control/users/user.entity';
import { SstResponsible } from '@modules/compliance/responsible-sst/entities/sst-responsible.entity';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceTargetType,
  EvidenceVersionView,
} from '@modules/evidence/types/evidence.types';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'node:crypto';
import { DataSource, EntityManager, In, IsNull, Repository } from 'typeorm';
import { ApproveRiskMatrixDto } from './dtos/risk-matrix-workflow.dto';
import { RiskMatrixParticipant } from './entities/risk-matrix-participant.entity';
import { RiskMatrixReviewTrigger } from './entities/risk-matrix-review-trigger.entity';
import { RiskMatrixVersion } from './entities/risk-matrix-version.entity';
import { RiskMatrix } from './entities/risk-matrix.entity';
import { RiskAssessment } from './risk-assessment.entity';
import {
  ApprovalBlockerCode,
  getApprovalBlockers,
  getDraftAfterChange,
} from './services/risk-matrix-workflow-policy';

export const RISK_MATRIX_DECLARATION_VERSION = '1.0';
export const RISK_MATRIX_DECLARATION =
  'Confirmo que el responsable SG-SST designado revisó técnicamente esta versión de la matriz de peligros y que la información registrada corresponde a la evaluación vigente de la empresa.';

const BLOCKER_MESSAGES: Record<ApprovalBlockerCode, string> = {
  ALREADY_APPROVED: 'La versión actual ya fue aprobada.',
  VERSION_CHANGED:
    'La matriz cambió desde que abriste esta pantalla. Recarga antes de aprobar.',
  EMPTY_MATRIX: 'Registra al menos una valoración antes de aprobar.',
  RESPONSIBLE_MISSING:
    'Completa el perfil del responsable SG-SST antes de aprobar.',
  LICENSE_EXPIRED: 'La licencia del responsable SG-SST está vencida.',
};

@Injectable()
export class RiskMatrixWorkflowService {
  constructor(
    @InjectRepository(RiskMatrix)
    private readonly matrixRepository: Repository<RiskMatrix>,
    @InjectRepository(RiskMatrixVersion)
    private readonly versionRepository: Repository<RiskMatrixVersion>,
    @InjectRepository(RiskAssessment)
    private readonly assessmentRepository: Repository<RiskAssessment>,
    @InjectRepository(SstResponsible)
    private readonly responsibleRepository: Repository<SstResponsible>,
    private readonly evidenceService: EvidenceService,
    private readonly dataSource: DataSource,
  ) {}

  async mutateDraft<T>(
    companyId: string,
    userId: string,
    mutation: (manager: EntityManager, matrix: RiskMatrix) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(RiskMatrix);
      const matrix = await this.ensureMatrix(manager, companyId, userId);
      Object.assign(matrix, getDraftAfterChange(matrix));
      matrix.updatedBy = userId;
      await repository.save(matrix);
      return mutation(manager, matrix);
    });
  }

  async ensureMatrix(
    manager: EntityManager,
    companyId: string,
    userId: string,
  ): Promise<RiskMatrix> {
    const repository = manager.getRepository(RiskMatrix);
    const existing = await repository.findOne({
      where: { companyId },
      lock: { mode: 'pessimistic_write' },
    });
    if (existing) return existing;
    return repository.save(
      repository.create({
        id: randomUUID(),
        companyId,
        currentVersion: 1,
        status: 'draft',
        updatedBy: userId,
      }),
    );
  }

  async getOverview(companyId: string) {
    const [matrix, assessmentCount, responsible, versions] = await Promise.all([
      this.matrixRepository.findOne({ where: { companyId } }),
      this.assessmentRepository.count({ where: { companyId } }),
      this.responsibleRepository.findOne({ where: { companyId } }),
      this.versionRepository.find({
        where: { companyId },
        relations: { technicalResponsible: true, approvingUser: true },
        order: { version: 'DESC' },
      }),
    ]);
    const status = matrix?.status ?? 'draft';
    const currentVersion = matrix?.currentVersion ?? 1;
    const blockers = getApprovalBlockers({
      status,
      currentVersion,
      expectedVersion: currentVersion,
      assessmentCount,
      hasResponsible: Boolean(responsible),
      licenseExpired: this.isLicenseExpired(responsible),
    });

    return {
      status,
      current_version: currentVersion,
      assessment_count: assessmentCount,
      can_approve: blockers.length === 0,
      blockers: blockers.map((code) => ({
        code,
        message: BLOCKER_MESSAGES[code],
      })),
      technical_responsible: responsible
        ? {
            name: responsible.fullName,
            license_number: responsible.licenseNumber,
            license_expires_at: responsible.licenseExpiresAt,
          }
        : null,
      versions: versions.map((version) => ({
        id: version.id,
        version: version.version,
        assessment_count: version.assessmentCount,
        technical_responsible_name:
          this.snapshotResponsibleName(version) ??
          version.technicalResponsible.fullName,
        approved_by_name: this.userName(version.approvingUser),
        approved_at: version.approvedAt,
        note: version.note,
        snapshot_hash: version.snapshotHash,
      })),
      declaration: RISK_MATRIX_DECLARATION,
    };
  }

  async approve(companyId: string, userId: string, dto: ApproveRiskMatrixDto) {
    await this.dataSource.transaction(async (manager) => {
      const matrices = manager.getRepository(RiskMatrix);
      let matrix = await matrices.findOne({
        where: { companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!matrix) {
        matrix = await matrices.save(
          matrices.create({
            id: randomUUID(),
            companyId,
            currentVersion: 1,
            status: 'draft',
            updatedBy: userId,
          }),
        );
      }

      const [
        assessments,
        responsible,
        company,
        arlEvidence,
        participants,
        reviewTriggers,
      ] = await Promise.all([
        manager.getRepository(RiskAssessment).find({
          where: { companyId },
          relations: {
            workCenter: true,
            workArea: true,
            position: true,
            hazard: { hazardFamily: true },
            responsible: true,
          },
          order: { id: 'ASC' },
        }),
        manager.getRepository(SstResponsible).findOne({ where: { companyId } }),
        manager.getRepository(Company).findOneByOrFail({ id: companyId }),
        this.evidenceService
          .listDomainEvidence(
            companyId,
            EvidenceTargetType.RISK_MATRIX_ARL,
            [matrix.id],
            manager,
          )
          .then((items) =>
            items.filter(
              (item) =>
                item.isCurrent &&
                Number(item.metadata.matrix_version) === matrix.currentVersion,
            ),
          ),
        manager.getRepository(RiskMatrixParticipant).find({
          where: {
            matrixId: matrix.id,
            matrixVersion: matrix.currentVersion,
          },
          order: { participatedAt: 'ASC', createdAt: 'ASC' },
        }),
        manager.getRepository(RiskMatrixReviewTrigger).find({
          where: { matrixId: matrix.id, resolvedAt: IsNull() },
          order: { detectedAt: 'ASC', createdAt: 'ASC' },
        }),
      ]);
      const blockers = getApprovalBlockers({
        status: matrix.status,
        currentVersion: matrix.currentVersion,
        expectedVersion: dto.expectedVersion,
        assessmentCount: assessments.length,
        hasResponsible: Boolean(responsible),
        licenseExpired: this.isLicenseExpired(responsible),
      });
      this.throwIfBlocked(blockers);

      const technicalResponsible = responsible!;
      const approvedAt = new Date();
      const note = dto.note?.trim() || null;
      const snapshot = this.buildSnapshot(
        company,
        matrix.currentVersion,
        technicalResponsible,
        assessments,
        userId,
        approvedAt,
        note,
        arlEvidence,
        participants,
        reviewTriggers,
      );
      await manager.getRepository(RiskMatrixVersion).save(
        manager.getRepository(RiskMatrixVersion).create({
          id: randomUUID(),
          companyId,
          matrixId: matrix.id,
          version: matrix.currentVersion,
          assessmentCount: assessments.length,
          technicalResponsibleId: technicalResponsible.id,
          approvedBy: userId,
          approvedAt,
          declarationVersion: RISK_MATRIX_DECLARATION_VERSION,
          declarationText: RISK_MATRIX_DECLARATION,
          note,
          snapshot,
          snapshotHash: createHash('sha256')
            .update(JSON.stringify(snapshot))
            .digest('hex'),
        }),
      );
      matrix.status = 'approved';
      matrix.updatedBy = userId;
      await matrices.save(matrix);
      if (reviewTriggers.length) {
        await manager.getRepository(RiskMatrixReviewTrigger).update(
          { id: In(reviewTriggers.map(({ id }) => id)) },
          {
            resolvedAt: approvedAt,
            resolvedByVersion: matrix.currentVersion,
          },
        );
      }
    });
    return this.getOverview(companyId);
  }

  private buildSnapshot(
    company: Company,
    version: number,
    responsible: SstResponsible,
    assessments: RiskAssessment[],
    approvedBy: string,
    approvedAt: Date,
    note: string | null,
    arlEvidence: EvidenceVersionView[],
    participants: RiskMatrixParticipant[],
    reviewTriggers: RiskMatrixReviewTrigger[],
  ): Record<string, unknown> {
    return {
      company: { id: company.id, name: company.name, nit: company.nit },
      matrix: { version },
      technical_responsible: {
        id: responsible.id,
        full_name: responsible.fullName,
        document_type: responsible.documentType,
        document_number: responsible.documentNumber,
        education_level: responsible.educationLevel,
        license_number: responsible.licenseNumber,
        license_expires_at: responsible.licenseExpiresAt,
      },
      approval: {
        approved_by: approvedBy,
        approved_at: approvedAt.toISOString(),
        declaration_version: RISK_MATRIX_DECLARATION_VERSION,
        declaration_text: RISK_MATRIX_DECLARATION,
        note,
      },
      arl_evidence: arlEvidence.map((evidence) => ({
        id: evidence.id,
        original_name: evidence.originalName,
        file_version: evidence.version,
        visit_date: evidence.metadata.visit_date,
        uploaded_at: evidence.uploadedAt,
      })),
      participation: participants.map((participant) => ({
        id: participant.id,
        participant_name: participant.participantName,
        role: participant.role,
        participated_at: participant.participatedAt,
        contribution: participant.contribution,
      })),
      review_triggers: reviewTriggers.map((trigger) => ({
        id: trigger.id,
        type: trigger.type,
        description: trigger.description,
        detected_at: trigger.detectedAt,
      })),
      assessments: assessments.map((assessment) => ({
        id: assessment.id,
        work_center: assessment.workCenter?.name ?? null,
        work_area: assessment.workArea?.name ?? null,
        position: assessment.position?.name ?? null,
        hazard: assessment.hazard?.name ?? null,
        hazard_family: assessment.hazard?.hazardFamily?.name ?? null,
        process_name: assessment.processName,
        activity: assessment.activity,
        is_routine: assessment.isRoutine,
        workers_exposed: assessment.workersExposed,
        existing_controls: assessment.existingControls,
        nd: assessment.nd,
        ne: assessment.ne,
        np: assessment.np,
        nc: assessment.nc,
        nr: assessment.nr,
        intervention_level: assessment.interventionLevel,
        acceptability: assessment.acceptability,
        status: assessment.status,
        last_review_date: assessment.lastReviewDate,
        next_review_date: assessment.nextReviewDate,
      })),
    };
  }

  private throwIfBlocked(blockers: ApprovalBlockerCode[]): void {
    const conflict = blockers.find((code) =>
      ['ALREADY_APPROVED', 'VERSION_CHANGED'].includes(code),
    );
    if (conflict) {
      throw new ConflictException(BLOCKER_MESSAGES[conflict], [
        { field: 'expected_version', message: BLOCKER_MESSAGES[conflict] },
      ]);
    }
    if (blockers.length) {
      throw new ValidationException(
        blockers.map((code) => ({
          field: code === 'EMPTY_MATRIX' ? 'assessments' : 'responsible',
          message: BLOCKER_MESSAGES[code],
        })),
      );
    }
  }

  private isLicenseExpired(responsible: SstResponsible | null): boolean {
    return Boolean(
      responsible &&
      responsible.licenseExpiresAt < new Date().toISOString().slice(0, 10),
    );
  }

  private userName(user: User): string {
    return `${user.firstName} ${user.lastName}`.trim() || user.email;
  }

  private snapshotResponsibleName(version: RiskMatrixVersion): string | null {
    const responsible = version.snapshot['technical_responsible'];
    if (!responsible || typeof responsible !== 'object') return null;
    const name = (responsible as Record<string, unknown>)['full_name'];
    return typeof name === 'string' ? name : null;
  }
}
