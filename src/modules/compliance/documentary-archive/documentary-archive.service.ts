import { ValidationException } from '@common/exceptions/validation.exception';
import { AuditEvent } from '@modules/evidence/entities/audit-event.entity';
import { EvidenceDocument } from '@modules/evidence/entities/evidence-document.entity';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import {
  ConfigureArchiveDocumentDto,
  SaveArchiveRetentionMatrixDto,
} from './documentary-archive.dto';
import { ArchiveDocumentRecord } from './entities/archive-document-record.entity';
import { ArchiveRetentionPolicyVersion } from './entities/archive-retention-policy-version.entity';
import {
  ALL_ARCHIVE_CATEGORY_DEFINITIONS,
  ARCHIVE_CATEGORY_DEFINITIONS,
  ArchiveCategory,
  RetentionTrigger,
  archiveCategoryDefinition,
  calculateRetentionUntil,
  resolveArchiveCategory,
  validateDocumentRetention,
  validateRetentionPolicy,
} from './services/documentary-archive-policy';

@Injectable()
export class DocumentaryArchiveService {
  constructor(
    @InjectRepository(ArchiveRetentionPolicyVersion)
    private readonly policyRepository: Repository<ArchiveRetentionPolicyVersion>,
    @InjectRepository(ArchiveDocumentRecord)
    private readonly recordRepository: Repository<ArchiveDocumentRecord>,
    @InjectRepository(EvidenceDocument)
    private readonly documentRepository: Repository<EvidenceDocument>,
    @InjectRepository(AuditEvent)
    private readonly auditRepository: Repository<AuditEvent>,
    private readonly dataSource: DataSource,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async overview(companyId: string, year: number) {
    this.validateYear(year);
    const applicableArticle = await this.requireArticleNine(companyId, year);
    const [policies, documents, records] = await Promise.all([
      this.policyRepository.find({
        where: { companyId, isCurrent: true },
        order: { category: 'ASC' },
      }),
      this.documentRepository.find({
        where: { companyId, validityYear: year },
        relations: { versions: true, links: true },
        order: { updatedAt: 'DESC' },
      }),
      this.recordRepository.find({ where: { companyId } }),
    ]);
    const policyByCategory = new Map(
      policies.map((item) => [item.category, item]),
    );
    const recordByDocument = new Map(
      records.map((item) => [item.documentId, item]),
    );
    const inventory = documents.flatMap((document) => {
      const currentVersion = document.versions.find(
        (version) => version.id === document.currentVersionId,
      );
      if (!currentVersion) return [];
      const targetTypes = [
        ...new Set(document.links.map((link) => link.targetType)),
      ];
      const standardCodes = document.links
        .map((link) => link.standardCode)
        .filter((code): code is string => Boolean(code));
      const suggestedCategory = resolveArchiveCategory({
        sensitivity: document.sensitivity,
        targetTypes,
        standardCodes,
      });
      const record = recordByDocument.get(document.id) ?? null;
      const category = record?.category ?? suggestedCategory;
      const policy = policyByCategory.get(category) ?? null;
      const retentionYears = policy
        ? Math.max(policy.retentionYears, record?.retentionYearsOverride ?? 0)
        : null;
      const triggerDate = this.resolveTriggerDate(
        record?.retentionStartDate ?? null,
        policy?.trigger ?? null,
        currentVersion.createdAt,
        year,
      );
      const isMedical = category === ArchiveCategory.MEDICAL_CONCEPTS;
      return [
        {
          document_id: document.id,
          evidence_version_id: currentVersion.id,
          display_name: isMedical
            ? 'Documento médico restringido'
            : currentVersion.originalName,
          original_name: isMedical ? null : currentVersion.originalName,
          classification: isMedical
            ? 'medical_restricted'
            : document.classification,
          sensitivity: document.sensitivity,
          validity_year: document.validityYear,
          uploaded_at: currentVersion.createdAt,
          version: currentVersion.versionNumber,
          version_count: document.versions.length,
          source: this.sourceLabel(targetTypes),
          source_route: this.sourceRoute(targetTypes, standardCodes),
          can_open_source: !isMedical,
          suggested_category: suggestedCategory,
          category,
          managed: Boolean(record && policy),
          custodian_name: record?.custodianName ?? null,
          storage_location: record?.storageLocation ?? null,
          policy_version: policy?.version ?? null,
          configured_policy_version:
            record?.policyVersionId === policy?.id
              ? (policy?.version ?? null)
              : null,
          policy_update_pending: Boolean(
            record && policy && record.policyVersionId !== policy.id,
          ),
          retention_trigger: policy?.trigger ?? null,
          retention_years: retentionYears,
          retention_start_date: triggerDate,
          retention_until:
            retentionYears === null
              ? null
              : calculateRetentionUntil(triggerDate, retentionYears),
          retention_years_override: record?.retentionYearsOverride ?? null,
          extension_reason: record?.extensionReason ?? null,
          state: this.documentState(record, policy, triggerDate),
        },
      ];
    });

    const coverage = ARCHIVE_CATEGORY_DEFINITIONS.map((definition) => {
      const categoryDocuments = inventory.filter(
        (document) => document.category === definition.category,
      );
      const managedDocuments = categoryDocuments.filter(
        (document) => document.managed,
      );
      return {
        category: definition.category,
        label: definition.label,
        description: definition.description,
        legal_minimum_years: definition.legalMinimumYears,
        document_count: categoryDocuments.length,
        managed_count: managedDocuments.length,
        status:
          managedDocuments.length > 0
            ? 'covered'
            : categoryDocuments.length > 0
              ? 'pending'
              : 'missing',
      };
    });
    const managedCount = inventory.filter(
      (document) => document.managed,
    ).length;
    const waitingForTrigger = inventory.filter(
      (document) => document.state === 'waiting_for_trigger',
    ).length;
    const matrixComplete =
      policies.length === ALL_ARCHIVE_CATEGORY_DEFINITIONS.length;

    return {
      year,
      workflow: {
        next_action: !matrixComplete
          ? 'configure_matrix'
          : managedCount < inventory.length
            ? 'classify_documents'
            : waitingForTrigger > 0
              ? 'complete_trigger_dates'
              : 'review_coverage',
        preparation:
          managedCount === 0
            ? 'not_started'
            : managedCount === inventory.length &&
                coverage.every((item) => item.status === 'covered')
              ? 'ready_for_review'
              : 'in_progress',
      },
      summary: {
        total_documents: inventory.length,
        managed_documents: managedCount,
        pending_documents: inventory.length - managedCount,
        restricted_documents: inventory.filter(
          (document) => document.sensitivity === EvidenceSensitivity.MEDICAL,
        ).length,
        configured_policies: policies.length,
        required_policies: ALL_ARCHIVE_CATEGORY_DEFINITIONS.length,
        covered_categories: coverage.filter((item) => item.status === 'covered')
          .length,
        required_categories: ARCHIVE_CATEGORY_DEFINITIONS.length,
        waiting_for_trigger: waitingForTrigger,
      },
      categories: ALL_ARCHIVE_CATEGORY_DEFINITIONS.map((definition) => {
        const policy = policyByCategory.get(definition.category);
        return {
          category: definition.category,
          label: definition.label,
          description: definition.description,
          legal_minimum_years: definition.legalMinimumYears,
          required_trigger: definition.requiredTrigger,
          policy: policy
            ? {
                id: policy.id,
                version: policy.version,
                retention_years: policy.retentionYears,
                trigger: policy.trigger,
                change_reason: policy.changeReason,
                created_at: policy.createdAt,
              }
            : null,
        };
      }),
      coverage,
      inventory,
      standard_context: {
        applicable_article: applicableArticle,
        standard_codes: ['ART9-09'],
      },
      validation_scope:
        'El inventario demuestra organización y trazabilidad documental; no autoriza eliminación automática ni certifica por sí solo el cumplimiento.',
    };
  }

  async saveMatrix(
    companyId: string,
    actorId: string,
    year: number,
    dto: SaveArchiveRetentionMatrixDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const expected = new Set(
      ALL_ARCHIVE_CATEGORY_DEFINITIONS.map((item) => item.category),
    );
    const supplied = new Set(dto.rules.map((item) => item.category));
    if (
      supplied.size !== expected.size ||
      [...expected].some((item) => !supplied.has(item))
    ) {
      throw new ValidationException([
        {
          field: 'rules',
          message:
            'Configura una regla para cada categoría de la matriz documental.',
        },
      ]);
    }
    const errors = dto.rules.flatMap((rule) => validateRetentionPolicy(rule));
    if (errors.length > 0) throw new ValidationException(errors);

    await this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        `documentary-archive-matrix:${companyId}`,
      ]);
      const policies = manager.getRepository(ArchiveRetentionPolicyVersion);
      const audits = manager.getRepository(AuditEvent);
      let changed = false;
      for (const rule of dto.rules) {
        const current = await policies.findOne({
          where: { companyId, category: rule.category, isCurrent: true },
          lock: { mode: 'pessimistic_write' },
        });
        if (
          current?.retentionYears === rule.retentionYears &&
          current.trigger === rule.trigger
        ) {
          continue;
        }
        if (current && !dto.changeReason?.trim()) {
          throw new ValidationException([
            {
              field: 'change_reason',
              message: 'Explica por qué cambia la estrategia de conservación.',
            },
          ]);
        }
        if (current) {
          current.isCurrent = false;
          await policies.save(current);
        }
        const definition = archiveCategoryDefinition(rule.category);
        await policies.save(
          policies.create({
            id: randomUUID(),
            companyId,
            category: rule.category,
            version: (current?.version ?? 0) + 1,
            retentionYears: rule.retentionYears,
            trigger: rule.trigger,
            legalMinimumYears: definition.legalMinimumYears,
            isCurrent: true,
            changeReason: dto.changeReason?.trim() || null,
            createdBy: actorId,
          }),
        );
        changed = true;
      }
      if (changed) {
        await audits.save(
          audits.create({
            id: randomUUID(),
            companyId,
            actorId,
            action: 'documentary_archive.matrix.updated',
            entityType: 'documentary_archive_matrix',
            entityId: companyId,
            safeSummary: { categories: dto.rules.map((item) => item.category) },
          }),
        );
      }
    });
    return this.overview(companyId, year);
  }

  async configureDocument(
    companyId: string,
    actorId: string,
    year: number,
    documentId: string,
    dto: ConfigureArchiveDocumentDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const [document, policy] = await Promise.all([
      this.documentRepository.findOne({
        where: { id: documentId, companyId, validityYear: year },
      }),
      this.policyRepository.findOne({
        where: { companyId, category: dto.category, isCurrent: true },
      }),
    ]);
    if (!document) {
      throw new ValidationException([
        {
          field: 'document_id',
          message: 'El documento no pertenece a esta vigencia.',
        },
      ]);
    }
    if (!policy) {
      throw new ValidationException([
        {
          field: 'category',
          message: 'Configura primero la retención de esta categoría.',
        },
      ]);
    }
    if (
      document.sensitivity === EvidenceSensitivity.MEDICAL &&
      dto.category !== ArchiveCategory.MEDICAL_CONCEPTS
    ) {
      throw new ValidationException([
        {
          field: 'category',
          message:
            'Los documentos médicos deben permanecer en la categoría restringida.',
        },
      ]);
    }
    const errors = validateDocumentRetention(
      policy.retentionYears,
      dto.retentionYearsOverride ?? null,
      dto.extensionReason ?? null,
    );
    if (errors.length > 0) throw new ValidationException(errors);

    await this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        `documentary-archive-document:${companyId}:${documentId}`,
      ]);
      const records = manager.getRepository(ArchiveDocumentRecord);
      const audits = manager.getRepository(AuditEvent);
      const existing = await records.findOne({
        where: { companyId, documentId },
        lock: { mode: 'pessimistic_write' },
      });
      const record =
        existing ??
        records.create({
          id: randomUUID(),
          companyId,
          documentId,
        });
      Object.assign(record, {
        category: dto.category,
        policyVersionId: policy.id,
        custodianName: dto.custodianName.trim(),
        storageLocation: dto.storageLocation.trim(),
        retentionStartDate: dto.retentionStartDate?.slice(0, 10) ?? null,
        retentionYearsOverride: dto.retentionYearsOverride ?? null,
        extensionReason: dto.extensionReason?.trim() || null,
        configuredBy: actorId,
      });
      await records.save(record);
      await audits.save(
        audits.create({
          id: randomUUID(),
          companyId,
          actorId,
          action: 'documentary_archive.document.configured',
          entityType: 'evidence_document',
          entityId: documentId,
          safeSummary: {
            category: dto.category,
            policy_version: policy.version,
            has_extension: Boolean(dto.retentionYearsOverride),
          },
        }),
      );
    });
    return this.overview(companyId, year);
  }

  private resolveTriggerDate(
    configuredDate: string | null,
    trigger: RetentionTrigger | null,
    documentDate: Date,
    year: number,
  ): string | null {
    if (configuredDate) return configuredDate;
    if (trigger === RetentionTrigger.DOCUMENT_DATE) {
      return documentDate.toISOString().slice(0, 10);
    }
    if (trigger === RetentionTrigger.VALIDITY_END) return `${year}-12-31`;
    return null;
  }

  private documentState(
    record: ArchiveDocumentRecord | null,
    policy: ArchiveRetentionPolicyVersion | null,
    triggerDate: string | null,
  ):
    | 'pending_classification'
    | 'missing_policy'
    | 'waiting_for_trigger'
    | 'retained' {
    if (!record) return 'pending_classification';
    if (!policy) return 'missing_policy';
    if (!triggerDate) return 'waiting_for_trigger';
    return 'retained';
  }

  private sourceLabel(targetTypes: EvidenceTargetType[]): string {
    if (targetTypes.includes(EvidenceTargetType.SST_POLICY_VERSION))
      return 'Política de SST';
    if (targetTypes.includes(EvidenceTargetType.SST_POLICY_DISSEMINATION))
      return 'Divulgación de política';
    if (targetTypes.includes(EvidenceTargetType.RISK_MATRIX_ARL))
      return 'Matriz de peligros';
    if (targetTypes.includes(EvidenceTargetType.CONTROL_MEASURE))
      return 'Medidas de control';
    if (targetTypes.includes(EvidenceTargetType.MEDICAL_EVALUATION))
      return 'Evaluaciones médicas';
    if (targetTypes.includes(EvidenceTargetType.COPASST_PERIOD))
      return 'COPASST';
    if (targetTypes.includes(EvidenceTargetType.COPASST_COMMITMENT))
      return 'Compromisos COPASST';
    if (targetTypes.includes(EvidenceTargetType.SOCIAL_SECURITY_PAYROLL))
      return 'Seguridad social';
    if (targetTypes.includes(EvidenceTargetType.ANNUAL_PLAN_ACTIVITY))
      return 'Plan anual';
    if (targetTypes.includes(EvidenceTargetType.PPE_DELIVERY))
      return 'Entrega de EPP';
    return 'Evidencias del estándar';
  }

  private sourceRoute(
    targetTypes: EvidenceTargetType[],
    standardCodes: string[],
  ): string {
    if (
      targetTypes.includes(EvidenceTargetType.SST_POLICY_VERSION) ||
      targetTypes.includes(EvidenceTargetType.SST_POLICY_DISSEMINATION)
    )
      return '/clients/sst-policy';
    if (targetTypes.includes(EvidenceTargetType.RISK_MATRIX_ARL))
      return '/clients/risk-matrix';
    if (targetTypes.includes(EvidenceTargetType.CONTROL_MEASURE))
      return '/clients/control-measures';
    if (targetTypes.includes(EvidenceTargetType.MEDICAL_EVALUATION))
      return '/clients/medical-evaluations';
    if (
      targetTypes.includes(EvidenceTargetType.COPASST_PERIOD) ||
      targetTypes.includes(EvidenceTargetType.COPASST_COMMITMENT)
    )
      return '/clients/copasst';
    if (targetTypes.includes(EvidenceTargetType.SOCIAL_SECURITY_PAYROLL))
      return '/clients/social-security';
    if (targetTypes.includes(EvidenceTargetType.ANNUAL_PLAN_ACTIVITY))
      return '/clients/annual-plan';
    if (targetTypes.includes(EvidenceTargetType.PPE_DELIVERY))
      return '/clients/ppe';
    const standard = standardCodes[0]?.slice(-2);
    return standard
      ? `/clients/documentary-archive#standard-${standard}`
      : '/clients/documentary-archive';
  }

  private async requireArticleNine(
    companyId: string,
    year: number,
  ): Promise<number> {
    const article = await this.standardContext.resolveApplicableArticle(
      companyId,
      `${year}-12-31`,
    );
    if (article !== 9) {
      throw new ValidationException([
        {
          field: 'year',
          message:
            'El archivo del Estándar 9 solo está disponible cuando aplica el Artículo 9.',
        },
      ]);
    }
    return article;
  }

  private validateYear(year: number): void {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new ValidationException([
        { field: 'year', message: 'Selecciona una vigencia válida.' },
      ]);
    }
  }
}
