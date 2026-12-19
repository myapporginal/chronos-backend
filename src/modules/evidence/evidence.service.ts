import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { PrivateStoragePort } from '@modules/compliance/storage/private-storage.port';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'node:crypto';
import {
  DataSource,
  EntityManager,
  FindOptionsWhere,
  In,
  IsNull,
  Repository,
} from 'typeorm';
import { AuditEvent } from './entities/audit-event.entity';
import { EvidenceDocument } from './entities/evidence-document.entity';
import { EvidenceLink } from './entities/evidence-link.entity';
import { EvidenceVersion } from './entities/evidence-version.entity';
import {
  extensionForEvidenceMime,
  validateEvidenceFile,
} from './services/evidence-file-policy';
import {
  evaluateEvidenceVigency,
  validateEvidenceVigency,
} from './services/evidence-vigency-policy';
import {
  EvidenceFile,
  EvidenceSensitivity,
  EvidenceTarget,
  EvidenceTargetType,
  EvidenceVersionView,
} from './types/evidence.types';

export interface SaveDomainEvidenceInput {
  documentId?: string;
  companyId: string;
  actorId: string;
  validityYear: number;
  classification: string;
  sensitivity: EvidenceSensitivity;
  target: EvidenceTarget;
  standardCodes?: string[];
  documentMetadata?: Record<string, unknown>;
  versionMetadata?: Record<string, unknown>;
  withinTransaction?: (manager: EntityManager) => Promise<void>;
  afterVersionSaved?: (
    manager: EntityManager,
    documentId: string,
    versionId: string,
  ) => Promise<void>;
  file: EvidenceFile;
}

@Injectable()
export class EvidenceService {
  constructor(
    @InjectRepository(EvidenceDocument)
    private readonly documentRepository: Repository<EvidenceDocument>,
    @InjectRepository(EvidenceVersion)
    private readonly versionRepository: Repository<EvidenceVersion>,
    @InjectRepository(EvidenceLink)
    private readonly linkRepository: Repository<EvidenceLink>,
    @InjectRepository(AuditEvent)
    private readonly auditRepository: Repository<AuditEvent>,
    private readonly dataSource: DataSource,
    private readonly storage: PrivateStoragePort,
  ) {}

  async saveDomainEvidence(
    input: SaveDomainEvidenceInput,
  ): Promise<EvidenceVersionView> {
    const mimeType = validateEvidenceFile(input.file);
    const contentHash = createHash('sha256')
      .update(input.file.buffer)
      .digest('hex');
    const stored = await this.storage.save({
      tenantId: input.companyId,
      extension: extensionForEvidenceMime(mimeType),
      content: input.file.buffer,
    });

    try {
      return await this.dataSource.transaction(async (manager) => {
        await input.withinTransaction?.(manager);
        const documents = manager.getRepository(EvidenceDocument);
        const versions = manager.getRepository(EvidenceVersion);
        const links = manager.getRepository(EvidenceLink);
        const audits = manager.getRepository(AuditEvent);
        const slotHash = this.slotHash(input);
        let document = input.documentId
          ? await documents.findOne({
              where: { id: input.documentId, companyId: input.companyId },
              lock: { mode: 'pessimistic_write' },
            })
          : await documents.findOne({
              where: { companyId: input.companyId, slotHash },
              lock: { mode: 'pessimistic_write' },
            });
        if (input.documentId && !document) throw new NotFoundException();

        if (!document) {
          document = await documents.save(
            documents.create({
              id: randomUUID(),
              companyId: input.companyId,
              validityYear: input.validityYear,
              classification: input.classification,
              sensitivity: input.sensitivity,
              slotHash,
              currentVersionId: null,
              currentContentHash: null,
              validFrom: null,
              validUntil: null,
              reviewDueOn: null,
              validitySource: null,
              warningDays: 30,
              metadata: input.documentMetadata ?? {},
              createdBy: input.actorId,
              updatedBy: input.actorId,
            }),
          );
          await links.save(
            links.create({
              id: randomUUID(),
              companyId: input.companyId,
              documentId: document.id,
              standardCode: null,
              targetType: input.target.type,
              targetId: input.target.id,
              contextKey: input.target.contextKey ?? null,
              document,
            }),
          );
          for (const standardCode of input.standardCodes ?? []) {
            await links.save(
              links.create({
                id: randomUUID(),
                companyId: input.companyId,
                documentId: document.id,
                standardCode,
                targetType: input.target.type,
                targetId: input.target.id,
                contextKey: input.target.contextKey ?? null,
                document,
              }),
            );
          }
        }

        const latest = await versions.findOne({
          where: { documentId: document.id },
          order: { versionNumber: 'DESC' },
        });
        const version = await versions.save(
          versions.create({
            id: randomUUID(),
            documentId: document.id,
            versionNumber: (latest?.versionNumber ?? 0) + 1,
            originalName: input.file.originalname.slice(0, 255),
            storageKey: stored.key,
            mimeType,
            sizeBytes: input.file.size,
            contentHash,
            metadata: input.versionMetadata ?? {},
            uploadedBy: input.actorId,
            document,
          }),
        );
        document.currentVersionId = version.id;
        document.currentContentHash = contentHash;
        document.updatedBy = input.actorId;
        await documents.save(document);
        await input.afterVersionSaved?.(manager, document.id, version.id);
        await audits.save(
          audits.create({
            id: randomUUID(),
            companyId: input.companyId,
            actorId: input.actorId,
            action: 'evidence.version.created',
            entityType: 'evidence_version',
            entityId: version.id,
            safeSummary: {
              document_id: document.id,
              classification: document.classification,
              version: version.versionNumber,
              mime_type: version.mimeType,
              size_bytes: version.sizeBytes,
            },
          }),
        );
        return this.toView(
          document,
          version,
          input.target,
          input.standardCodes ?? [],
        );
      });
    } catch (error) {
      await this.storage.remove(stored.key);
      throw error;
    }
  }

  async downloadVersion(companyId: string, actorId: string, versionId: string) {
    const version = await this.versionRepository.findOne({
      where: { id: versionId, document: { companyId } },
      relations: { document: true },
    });
    if (!version) throw new NotFoundException();
    const content = await this.storage.read(version.storageKey);
    await this.auditRepository.save(
      this.auditRepository.create({
        id: randomUUID(),
        companyId,
        actorId,
        action: 'evidence.version.downloaded',
        entityType: 'evidence_version',
        entityId: version.id,
        safeSummary: {
          document_id: version.documentId,
          version: version.versionNumber,
          mime_type: version.mimeType,
          size_bytes: version.sizeBytes,
        },
      }),
    );
    return {
      evidence: {
        id: version.id,
        originalName: version.originalName,
        mimeType: version.mimeType,
        sizeBytes: version.sizeBytes,
        version: version.versionNumber,
        createdAt: version.createdAt,
      },
      content,
    };
  }

  async downloadDomainVersion(
    companyId: string,
    actorId: string,
    versionId: string,
    targetType: EvidenceTargetType,
  ) {
    const version = await this.versionRepository.findOne({
      where: { id: versionId, document: { companyId } },
      relations: { document: { links: true } },
    });
    const belongsToDomain = version?.document.links.some(
      (link) =>
        link.companyId === companyId &&
        link.targetType === targetType &&
        link.standardCode === null,
    );
    if (!version || !belongsToDomain) throw new NotFoundException();
    return this.downloadVersion(companyId, actorId, versionId);
  }

  async listDomainEvidence(
    companyId: string,
    targetType: EvidenceTarget['type'],
    targetIds?: string[],
    manager?: EntityManager,
  ): Promise<EvidenceVersionView[]> {
    if (targetIds?.length === 0) return [];
    const where: FindOptionsWhere<EvidenceLink> = {
      companyId,
      targetType,
      standardCode: IsNull(),
    };
    if (targetIds) where.targetId = In(targetIds);
    const links = await (
      manager?.getRepository(EvidenceLink) ?? this.linkRepository
    ).find({
      where,
      relations: {
        document: { versions: { uploader: true }, links: true },
      },
    });
    return links.flatMap((link) =>
      link.document.versions
        .slice()
        .sort((left, right) => right.versionNumber - left.versionNumber)
        .map((version) => this.toLinkedView(link, version)),
    );
  }

  async hasCurrentDomainEvidence(
    companyId: string,
    targetType: EvidenceTarget['type'],
    targetId: string,
  ): Promise<boolean> {
    const evidence = await this.listDomainEvidence(companyId, targetType, [
      targetId,
    ]);
    return evidence.some((item) => item.isCurrent);
  }

  async createStandardEvidence(input: {
    companyId: string;
    actorId: string;
    standardCode: string;
    validityYear: number;
    classification: string;
    file: EvidenceFile;
  }): Promise<EvidenceVersionView> {
    return this.saveDomainEvidence({
      companyId: input.companyId,
      actorId: input.actorId,
      validityYear: input.validityYear,
      classification: input.classification,
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: {
        type: EvidenceTargetType.STANDARD,
        id: input.companyId,
        contextKey: `${input.standardCode}:${randomUUID()}`,
      },
      standardCodes: [input.standardCode],
      file: input.file,
    });
  }

  async updateDocumentVigency(input: {
    companyId: string;
    actorId: string;
    documentId: string;
    allowedTargetTypes: EvidenceTargetType[];
    validFrom: string | null;
    validUntil: string | null;
    reviewDueOn: string | null;
    validitySource: string | null;
    warningDays: number;
  }) {
    const configuration = {
      validFrom: input.validFrom,
      validUntil: input.validUntil,
      reviewDueOn: input.reviewDueOn,
      source: input.validitySource?.trim() || null,
      warningDays: input.warningDays,
    };
    const errors = validateEvidenceVigency(configuration);
    if (errors.length > 0) throw new ValidationException(errors);

    const document = await this.documentRepository.findOne({
      where: { id: input.documentId, companyId: input.companyId },
      relations: { links: true },
    });
    const isAllowed = document?.links.some(
      (link) =>
        link.standardCode !== null &&
        input.allowedTargetTypes.includes(link.targetType),
    );
    if (
      !document ||
      !isAllowed ||
      document.sensitivity === EvidenceSensitivity.MEDICAL
    ) {
      throw new NotFoundException();
    }

    document.validFrom = configuration.validFrom;
    document.validUntil = configuration.validUntil;
    document.reviewDueOn = configuration.reviewDueOn;
    document.validitySource = configuration.source;
    document.warningDays = configuration.warningDays;
    document.updatedBy = input.actorId;
    await this.documentRepository.save(document);
    await this.auditRepository.save(
      this.auditRepository.create({
        id: randomUUID(),
        companyId: input.companyId,
        actorId: input.actorId,
        action: 'evidence.vigency.updated',
        entityType: 'evidence_document',
        entityId: document.id,
        safeSummary: {
          valid_from: document.validFrom,
          valid_until: document.validUntil,
          review_due_on: document.reviewDueOn,
          warning_days: document.warningDays,
        },
      }),
    );
    return this.vigencyView(document);
  }

  async addDocumentVersion(
    companyId: string,
    actorId: string,
    documentId: string,
    file: EvidenceFile,
  ): Promise<EvidenceVersionView> {
    const document = await this.documentRepository.findOne({
      where: { id: documentId, companyId },
      relations: { links: true },
    });
    const target = document?.links.find((link) => link.standardCode === null);
    if (
      !document ||
      !target ||
      target.targetType !== EvidenceTargetType.STANDARD ||
      document.sensitivity !== EvidenceSensitivity.INTERNAL
    ) {
      throw new NotFoundException();
    }
    return this.saveDomainEvidence({
      documentId,
      companyId,
      actorId,
      validityYear: document.validityYear,
      classification: document.classification,
      sensitivity: document.sensitivity,
      target: {
        type: target.targetType,
        id: target.targetId,
        contextKey: target.contextKey ?? undefined,
      },
      standardCodes: document.links
        .map((link) => link.standardCode)
        .filter((code): code is string => Boolean(code)),
      documentMetadata: document.metadata,
      file,
    });
  }

  async listStandardEvidence(
    companyId: string,
    standardCode: string,
    validityYear: number,
    allowedTargetTypes: EvidenceTargetType[] = [EvidenceTargetType.STANDARD],
  ): Promise<EvidenceVersionView[]> {
    const links = await this.linkRepository.find({
      where: { companyId, standardCode },
      relations: {
        document: { versions: { uploader: true }, links: true },
      },
    });
    return links
      .filter(
        (link) =>
          link.document.validityYear === validityYear &&
          link.document.sensitivity !== EvidenceSensitivity.MEDICAL &&
          allowedTargetTypes.includes(link.targetType),
      )
      .flatMap((link) =>
        link.document.versions
          .slice()
          .sort((left, right) => right.versionNumber - left.versionNumber)
          .map((version) => this.toLinkedView(link, version)),
      );
  }

  async downloadStandardVersion(
    companyId: string,
    actorId: string,
    versionId: string,
    allowedTargetTypes: EvidenceTargetType[] = [EvidenceTargetType.STANDARD],
  ) {
    const version = await this.versionRepository.findOne({
      where: { id: versionId, document: { companyId } },
      relations: { document: { links: true } },
    });
    const isStandardDocument = version?.document.links.some(
      (link) =>
        link.standardCode !== null &&
        allowedTargetTypes.includes(link.targetType),
    );
    if (
      !version ||
      !isStandardDocument ||
      version.document.sensitivity === EvidenceSensitivity.MEDICAL
    ) {
      throw new NotFoundException();
    }
    return this.downloadVersion(companyId, actorId, versionId);
  }

  private slotHash(input: SaveDomainEvidenceInput): string {
    return createHash('sha256')
      .update(
        [
          input.companyId,
          input.validityYear,
          input.classification,
          input.target.type,
          input.target.id,
          input.target.contextKey ?? '',
          [...(input.standardCodes ?? [])].sort().join(','),
        ].join(':'),
      )
      .digest('hex');
  }

  private toView(
    document: EvidenceDocument,
    version: EvidenceVersion,
    target: EvidenceTarget,
    standardCodes: string[],
  ): EvidenceVersionView {
    return {
      id: version.id,
      documentId: document.id,
      companyId: document.companyId,
      classification: document.classification,
      sensitivity: document.sensitivity,
      validityYear: document.validityYear,
      originalName: version.originalName,
      mimeType: version.mimeType,
      sizeBytes: version.sizeBytes,
      contentHash: version.contentHash,
      version: version.versionNumber,
      isCurrent: document.currentVersionId === version.id,
      uploadedBy: version.uploadedBy,
      uploadedAt: version.createdAt,
      metadata: { ...document.metadata, ...version.metadata },
      targetType: target.type,
      targetId: target.id,
      contextKey: target.contextKey ?? null,
      standardCodes,
      ...this.vigencyView(document),
    };
  }

  private toLinkedView(
    link: EvidenceLink,
    version: EvidenceVersion,
  ): EvidenceVersionView {
    const document = link.document;
    const uploaderName = version.uploader
      ? `${version.uploader.firstName} ${version.uploader.lastName}`.trim() ||
        version.uploader.email
      : undefined;
    return {
      ...this.toView(
        document,
        version,
        {
          type: link.targetType,
          id: link.targetId,
          contextKey: link.contextKey ?? undefined,
        },
        document.links
          .map((item) => item.standardCode)
          .filter((code): code is string => Boolean(code)),
      ),
      uploadedByName: uploaderName,
    };
  }

  private vigencyView(document: EvidenceDocument) {
    const vigency = evaluateEvidenceVigency(
      {
        validUntil: document.validUntil ?? null,
        reviewDueOn: document.reviewDueOn ?? null,
        warningDays: document.warningDays ?? 30,
      },
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Bogota',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date()),
    );
    return {
      validFrom: document.validFrom ?? null,
      validUntil: document.validUntil ?? null,
      reviewDueOn: document.reviewDueOn ?? null,
      validitySource: document.validitySource ?? null,
      warningDays: document.warningDays ?? 30,
      vigency,
    };
  }
}
