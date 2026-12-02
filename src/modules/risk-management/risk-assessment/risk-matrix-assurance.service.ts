import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { User } from '@modules/access-control/users/user.entity';
import { PrivateStoragePort } from '@modules/compliance/storage/private-storage.port';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import {
  RegisterRiskMatrixParticipationDto,
  ReportRiskMatrixChangeDto,
  UploadRiskMatrixArlEvidenceDto,
} from './dtos/risk-matrix-assurance.dto';
import { RiskMatrixArlEvidence } from './entities/risk-matrix-arl-evidence.entity';
import { RiskMatrixParticipant } from './entities/risk-matrix-participant.entity';
import { RiskMatrixReviewTrigger } from './entities/risk-matrix-review-trigger.entity';
import { RiskMatrixVersion } from './entities/risk-matrix-version.entity';
import { RiskMatrix } from './entities/risk-matrix.entity';
import { RiskMatrixWorkflowService } from './risk-matrix-workflow.service';
import {
  evaluateMatrixReview,
  getArlEvidenceStatus,
} from './services/risk-matrix-assurance-policy';
import { MatrixParticipantRole } from './types/risk-matrix-assurance.types';

export interface UploadedRiskMatrixFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class RiskMatrixAssuranceService {
  constructor(
    @InjectRepository(RiskMatrix)
    private readonly matrixRepository: Repository<RiskMatrix>,
    @InjectRepository(RiskMatrixVersion)
    private readonly versionRepository: Repository<RiskMatrixVersion>,
    @InjectRepository(RiskMatrixArlEvidence)
    private readonly evidenceRepository: Repository<RiskMatrixArlEvidence>,
    @InjectRepository(RiskMatrixParticipant)
    private readonly participantRepository: Repository<RiskMatrixParticipant>,
    @InjectRepository(RiskMatrixReviewTrigger)
    private readonly triggerRepository: Repository<RiskMatrixReviewTrigger>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly dataSource: DataSource,
    private readonly storage: PrivateStoragePort,
    private readonly workflowService: RiskMatrixWorkflowService,
  ) {}

  async getOverview(companyId: string) {
    const [matrix, latestApproval, evidence, participants, triggers, workers] =
      await Promise.all([
        this.matrixRepository.findOne({ where: { companyId } }),
        this.versionRepository.findOne({
          where: { companyId },
          order: { version: 'DESC' },
        }),
        this.evidenceRepository.find({
          where: { companyId },
          relations: { uploader: true },
          order: { createdAt: 'DESC' },
        }),
        this.participantRepository.find({
          where: { companyId },
          relations: { creator: true },
          order: { participatedAt: 'DESC', createdAt: 'DESC' },
        }),
        this.triggerRepository.find({
          where: { companyId },
          relations: { creator: true },
          order: { detectedAt: 'DESC', createdAt: 'DESC' },
        }),
        this.employeeRepository
          .createQueryBuilder('employee')
          .innerJoin('employee.workCenter', 'workCenter')
          .where('workCenter.companyId = :companyId', { companyId })
          .andWhere('employee.isActive = true')
          .orderBy('employee.firstName', 'ASC')
          .addOrderBy('employee.lastName', 'ASC')
          .getMany(),
      ]);

    const currentVersion = matrix?.currentVersion ?? 1;
    const currentEvidence = evidence.find(
      (item) => item.matrixVersion === currentVersion && item.isCurrent,
    );
    const openTriggerCount = triggers.filter((item) => !item.resolvedAt).length;
    const review = evaluateMatrixReview({
      currentVersion,
      latestApprovedVersion: latestApproval?.version ?? null,
      latestApprovedAt: latestApproval?.approvedAt ?? null,
      openTriggerCount,
    });

    return {
      arl_evidence_status: getArlEvidenceStatus(
        currentVersion,
        evidence
          .filter((item) => item.isCurrent)
          .map((item) => item.matrixVersion),
      ),
      current_arl_evidence: currentEvidence
        ? this.toEvidenceView(currentEvidence)
        : null,
      arl_evidence_history: evidence.map((item) => this.toEvidenceView(item)),
      participation: participants.map((item) => ({
        id: item.id,
        matrix_version: item.matrixVersion,
        employee_id: item.employeeId,
        participant_name: item.participantName,
        role: item.role,
        participated_at: item.participatedAt,
        contribution: item.contribution,
        registered_by_name: this.userName(item.creator),
      })),
      review_status: review.status,
      next_review_date: review.nextReviewDate,
      review_triggers: triggers.map((item) => ({
        id: item.id,
        matrix_version: item.matrixVersion,
        type: item.type,
        description: item.description,
        detected_at: item.detectedAt,
        is_open: !item.resolvedAt,
        resolved_at: item.resolvedAt,
        resolved_by_version: item.resolvedByVersion,
        reported_by_name: this.userName(item.creator),
      })),
      workers: workers.map((worker) => ({
        id: worker.id,
        name: `${worker.firstName} ${worker.lastName}`.trim(),
        document_number: worker.documentNumber,
      })),
      validation_scope:
        'La aprobación técnica y la evidencia ARL se muestran por separado. Un archivo pendiente no bloquea la aprobación ni equivale por sí mismo a incumplimiento.',
    };
  }

  async uploadArlEvidence(
    companyId: string,
    userId: string,
    dto: UploadRiskMatrixArlEvidenceDto,
    file: UploadedRiskMatrixFile,
  ) {
    this.validateNotFuture(dto.visitDate, 'visit_date');
    const stored = await this.storage.save({
      tenantId: companyId,
      extension: this.extensionFor(file.mimetype),
      content: file.buffer,
    });
    try {
      await this.dataSource.transaction(async (manager) => {
        const matrix = await this.workflowService.ensureMatrix(
          manager,
          companyId,
          userId,
        );
        const repository = manager.getRepository(RiskMatrixArlEvidence);
        const latest = await repository.findOne({
          where: {
            matrixId: matrix.id,
            matrixVersion: matrix.currentVersion,
          },
          order: { fileVersion: 'DESC' },
        });
        await repository.update(
          {
            matrixId: matrix.id,
            matrixVersion: matrix.currentVersion,
            isCurrent: true,
          },
          { isCurrent: false },
        );
        await repository.save(
          repository.create({
            id: randomUUID(),
            companyId,
            matrixId: matrix.id,
            matrixVersion: matrix.currentVersion,
            originalName: file.originalname.slice(0, 255),
            storageKey: stored.key,
            mimeType: file.mimetype,
            sizeBytes: file.size,
            fileVersion: (latest?.fileVersion ?? 0) + 1,
            isCurrent: true,
            visitDate: dto.visitDate,
            notes: dto.notes?.trim() || null,
            uploadedBy: userId,
          }),
        );
      });
    } catch (error) {
      await this.storage.remove(stored.key);
      throw error;
    }
    return this.getOverview(companyId);
  }

  async registerParticipation(
    companyId: string,
    userId: string,
    dto: RegisterRiskMatrixParticipationDto,
  ) {
    this.validateNotFuture(dto.participatedAt, 'participated_at');
    const { employeeId, participantName } = await this.resolveParticipant(
      companyId,
      dto,
    );
    await this.dataSource.transaction(async (manager) => {
      const matrix = await this.workflowService.ensureMatrix(
        manager,
        companyId,
        userId,
      );
      await manager.getRepository(RiskMatrixParticipant).save(
        manager.getRepository(RiskMatrixParticipant).create({
          id: randomUUID(),
          companyId,
          matrixId: matrix.id,
          matrixVersion: matrix.currentVersion,
          employeeId,
          participantName,
          role: dto.role,
          participatedAt: dto.participatedAt,
          contribution: dto.contribution?.trim() || null,
          createdBy: userId,
        }),
      );
    });
    return this.getOverview(companyId);
  }

  async reportChange(
    companyId: string,
    userId: string,
    dto: ReportRiskMatrixChangeDto,
  ) {
    this.validateNotFuture(dto.detectedAt, 'detected_at');
    await this.workflowService.mutateDraft(
      companyId,
      userId,
      async (manager, matrix) => {
        await manager.getRepository(RiskMatrixReviewTrigger).save(
          manager.getRepository(RiskMatrixReviewTrigger).create({
            id: randomUUID(),
            companyId,
            matrixId: matrix.id,
            matrixVersion: matrix.currentVersion,
            type: dto.type,
            description: dto.description.trim(),
            detectedAt: dto.detectedAt,
            resolvedAt: null,
            resolvedByVersion: null,
            createdBy: userId,
          }),
        );
      },
    );
    return this.getOverview(companyId);
  }

  async downloadEvidence(companyId: string, evidenceId: string) {
    const evidence = await this.evidenceRepository.findOne({
      where: { id: evidenceId, companyId },
    });
    if (!evidence) throw new NotFoundException();
    return { evidence, content: await this.storage.read(evidence.storageKey) };
  }

  private async resolveParticipant(
    companyId: string,
    dto: RegisterRiskMatrixParticipationDto,
  ): Promise<{ employeeId: string | null; participantName: string }> {
    if (dto.role === MatrixParticipantRole.WORKER) {
      if (!dto.employeeId) {
        throw new ValidationException([
          {
            field: 'employee_id',
            message: 'Selecciona el trabajador que participó.',
          },
        ]);
      }
      const employee = await this.employeeRepository.findOne({
        where: { id: dto.employeeId },
        relations: { workCenter: true },
      });
      if (!employee || employee.workCenter.companyId !== companyId) {
        throw new ValidationException([
          {
            field: 'employee_id',
            message: 'El trabajador no pertenece a esta empresa.',
          },
        ]);
      }
      return {
        employeeId: employee.id,
        participantName: `${employee.firstName} ${employee.lastName}`.trim(),
      };
    }
    const participantName = dto.participantName?.trim();
    if (!participantName) {
      throw new ValidationException([
        {
          field: 'participant_name',
          message: 'Escribe el nombre del participante.',
        },
      ]);
    }
    return { employeeId: null, participantName };
  }

  private toEvidenceView(evidence: RiskMatrixArlEvidence) {
    return {
      id: evidence.id,
      matrix_version: evidence.matrixVersion,
      file_version: evidence.fileVersion,
      is_current: evidence.isCurrent,
      original_name: evidence.originalName,
      mime_type: evidence.mimeType,
      size_bytes: evidence.sizeBytes,
      visit_date: evidence.visitDate,
      notes: evidence.notes,
      uploaded_by_name: this.userName(evidence.uploader),
      uploaded_at: evidence.createdAt,
    };
  }

  private validateNotFuture(value: string, field: string): void {
    if (value > new Date().toISOString().slice(0, 10)) {
      throw new ValidationException([
        { field, message: 'La fecha no puede estar en el futuro.' },
      ]);
    }
  }

  private extensionFor(mimeType: string): string {
    if (mimeType === 'application/pdf') return 'pdf';
    if (mimeType === 'image/png') return 'png';
    return 'jpg';
  }

  private userName(user: User): string {
    return `${user.firstName} ${user.lastName}`.trim() || user.email;
  }
}
