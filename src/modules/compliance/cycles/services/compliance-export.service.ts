import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { AuditEvent } from '@modules/evidence/entities/audit-event.entity';
import { EvidenceVersion } from '@modules/evidence/entities/evidence-version.entity';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import archiver from 'archiver';
import { randomUUID } from 'node:crypto';
import { PassThrough, Readable } from 'node:stream';
import PDFDocument from 'pdfkit';
import { In, IsNull, Not, Repository } from 'typeorm';
import { ARTICLE_NINE_STANDARDS } from '../../standards/article-nine-standards.catalog';
import { ComplianceApplicabilityVersion } from '../entities/compliance-applicability-version.entity';
import { ComplianceCycle } from '../entities/compliance-cycle.entity';
import { StandardAssessment } from '../entities/standard-assessment.entity';
import {
  SelectedEvidenceSnapshot,
  StandardPreparationStatus,
  StandardSelfAssessmentStatus,
} from '../types/compliance-cycle.types';

export interface ComplianceExportFile {
  fileName: string;
  mimeType: 'application/pdf' | 'application/zip';
  stream: Readable;
}

interface SelectedExportEvidence {
  standardCode: string;
  snapshot: SelectedEvidenceSnapshot;
  version: EvidenceVersion;
  archivePath: string;
}

interface ComplianceExportContext {
  company: Company;
  cycle: ComplianceCycle;
  applicability: ComplianceApplicabilityVersion;
  assessments: StandardAssessment[];
  selected: SelectedExportEvidence[];
}

@Injectable()
export class ComplianceExportService {
  constructor(
    @InjectRepository(ComplianceCycle)
    private readonly cycleRepository: Repository<ComplianceCycle>,
    @InjectRepository(StandardAssessment)
    private readonly assessmentRepository: Repository<StandardAssessment>,
    @InjectRepository(ComplianceApplicabilityVersion)
    private readonly applicabilityRepository: Repository<ComplianceApplicabilityVersion>,
    @InjectRepository(Company)
    private readonly companyRepository: Repository<Company>,
    @InjectRepository(EvidenceVersion)
    private readonly evidenceVersionRepository: Repository<EvidenceVersion>,
    @InjectRepository(AuditEvent)
    private readonly auditRepository: Repository<AuditEvent>,
    private readonly evidenceService: EvidenceService,
  ) {}

  async reviewPdf(
    companyId: string,
    actorId: string,
    year: number,
    allowedTargetTypes: EvidenceTargetType[],
  ): Promise<ComplianceExportFile> {
    const context = await this.loadContext(
      companyId,
      year,
      allowedTargetTypes,
      false,
    );
    const stream = this.buildReviewPdf(context);
    await this.recordExport(context, actorId, 'compliance.review.exported', {
      format: 'pdf',
      evidence_count: uniqueVersions(context.selected).length,
    });
    return {
      fileName: `revision-articulo-9-${year}.pdf`,
      mimeType: 'application/pdf',
      stream,
    };
  }

  async evidenceZip(
    companyId: string,
    actorId: string,
    year: number,
    allowedTargetTypes: EvidenceTargetType[],
  ): Promise<ComplianceExportFile> {
    const context = await this.loadContext(
      companyId,
      year,
      allowedTargetTypes,
      true,
    );
    return {
      fileName: `evidencias-articulo-9-${year}.zip`,
      mimeType: 'application/zip',
      stream: this.buildEvidenceZip(context, actorId),
    };
  }

  private async loadContext(
    companyId: string,
    year: number,
    allowedTargetTypes: EvidenceTargetType[],
    requireEvidence: boolean,
  ): Promise<ComplianceExportContext> {
    const [company, cycle] = await Promise.all([
      this.companyRepository.findOne({ where: { id: companyId } }),
      this.cycleRepository.findOne({ where: { companyId, year } }),
    ]);
    if (!company || !cycle) throw new NotFoundException();
    const [applicability, assessments] = await Promise.all([
      this.applicabilityRepository.findOne({
        where: { cycleId: cycle.id, companyId, effectiveTo: IsNull() },
        order: { version: 'DESC' },
      }),
      this.assessmentRepository.find({
        where: { cycleId: cycle.id, companyId },
        order: { standardCode: 'ASC' },
      }),
    ]);
    if (!applicability) throw new NotFoundException();
    if (applicability.applicableArticle !== 9) {
      throw new ValidationException([
        {
          field: 'cycle',
          message:
            'La exportación de 21 estándares requiere una vigencia del Artículo 9.',
        },
      ]);
    }
    const selected = await this.resolveSelectedEvidence(
      companyId,
      year,
      assessments,
      allowedTargetTypes,
    );
    if (requireEvidence && selected.length === 0) {
      throw new ValidationException([
        {
          field: 'evidence',
          message:
            'Aún no hay evidencias seleccionadas en las autoevaluaciones de esta vigencia.',
        },
      ]);
    }
    return { company, cycle, applicability, assessments, selected };
  }

  private async resolveSelectedEvidence(
    companyId: string,
    year: number,
    assessments: StandardAssessment[],
    allowedTargetTypes: EvidenceTargetType[],
  ): Promise<SelectedExportEvidence[]> {
    const requested = assessments.flatMap((assessment) =>
      assessment.selectedEvidence.map((snapshot) => ({
        standardCode: assessment.standardCode,
        snapshot,
      })),
    );
    if (requested.length === 0) return [];
    const ids = [
      ...new Set(requested.map(({ snapshot }) => snapshot.versionId)),
    ];
    const versions = await this.evidenceVersionRepository.find({
      where: {
        id: In(ids),
        document: {
          companyId,
          validityYear: year,
          sensitivity: Not(EvidenceSensitivity.MEDICAL),
        },
      },
      relations: { document: { links: true } },
    });
    const byId = new Map(versions.map((version) => [version.id, version]));
    return requested.map(({ standardCode, snapshot }) => {
      const version = byId.get(snapshot.versionId);
      if (
        !version ||
        !this.canExportVersion(
          version,
          snapshot,
          companyId,
          year,
          standardCode,
          allowedTargetTypes,
        )
      ) {
        throw new ValidationException([
          {
            field: 'evidence',
            message:
              'El expediente contiene una evidencia que ya no está disponible o no tienes permiso para exportar.',
          },
        ]);
      }
      return {
        standardCode,
        snapshot,
        version,
        archivePath: archivePath(version),
      };
    });
  }

  private canExportVersion(
    version: EvidenceVersion,
    snapshot: SelectedEvidenceSnapshot,
    companyId: string,
    year: number,
    standardCode: string,
    allowedTargetTypes: EvidenceTargetType[],
  ): boolean {
    const document = version.document;
    return (
      document.companyId === companyId &&
      document.validityYear === year &&
      document.sensitivity !== EvidenceSensitivity.MEDICAL &&
      version.documentId === snapshot.documentId &&
      version.versionNumber === snapshot.version &&
      version.originalName === snapshot.originalName &&
      version.contentHash === snapshot.contentHash &&
      document.links.some(
        (link) =>
          link.companyId === companyId &&
          link.standardCode === standardCode &&
          allowedTargetTypes.includes(link.targetType),
      )
    );
  }

  private buildReviewPdf(context: ComplianceExportContext): Readable {
    const document = new PDFDocument({
      size: 'A4',
      margin: 46,
      compress: false,
      info: {
        Title: `Revisión de estándares mínimos ${context.cycle.year}`,
        Author: context.company.name,
        Subject: 'Artículo 9 de la Resolución 0312 de 2019',
      },
    });
    const output = new PassThrough();
    document.pipe(output);
    writeReviewDocument(document, context);
    document.end();
    return output;
  }

  private buildEvidenceZip(
    context: ComplianceExportContext,
    actorId: string,
  ): Readable {
    const output = new PassThrough();
    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.on('error', (error) => output.destroy(error));
    archive.pipe(output);
    archive.append(JSON.stringify(exportManifest(context), null, 2), {
      name: 'manifest.json',
    });
    void this.appendEvidenceFiles(archive, output, context, actorId);
    return output;
  }

  private async appendEvidenceFiles(
    archive: archiver.Archiver,
    output: PassThrough,
    context: ComplianceExportContext,
    actorId: string,
  ): Promise<void> {
    try {
      for (const selected of uniqueVersions(context.selected)) {
        const { content } = await this.evidenceService.downloadVersion(
          context.company.id,
          actorId,
          selected.version.id,
        );
        archive.append(content, { name: selected.archivePath });
      }
      await archive.finalize();
      await this.recordExport(
        context,
        actorId,
        'compliance.evidence_archive.exported',
        {
          format: 'zip',
          evidence_count: uniqueVersions(context.selected).length,
        },
      );
    } catch (error) {
      archive.abort();
      output.destroy(error as Error);
    }
  }

  private async recordExport(
    context: ComplianceExportContext,
    actorId: string,
    action: string,
    safeSummary: Record<string, unknown>,
  ): Promise<void> {
    await this.auditRepository.save(
      this.auditRepository.create({
        id: randomUUID(),
        companyId: context.company.id,
        actorId,
        action,
        entityType: 'compliance_cycle',
        entityId: context.cycle.id,
        safeSummary: { year: context.cycle.year, article: 9, ...safeSummary },
      }),
    );
  }
}

function writeReviewDocument(
  document: PDFKit.PDFDocument,
  context: ComplianceExportContext,
): void {
  const assessmentByCode = new Map(
    context.assessments.map((assessment) => [
      assessment.standardCode,
      assessment,
    ]),
  );
  writeReviewHeader(document, context);
  for (const standard of ARTICLE_NINE_STANDARDS) {
    writeStandardReview(
      document,
      standard,
      assessmentByCode.get(standard.code),
    );
  }
  document
    .font('Helvetica-Oblique')
    .fontSize(8.5)
    .text(
      'Este reporte organiza la revisión y sus soportes. No constituye certificación automática de cumplimiento.',
    );
}

function writeReviewHeader(
  document: PDFKit.PDFDocument,
  context: ComplianceExportContext,
): void {
  document
    .font('Helvetica-Bold')
    .fontSize(18)
    .text('Revisión de estándares mínimos');
  document
    .font('Helvetica')
    .fontSize(10)
    .text('Artículo 9 · Resolución 0312 de 2019')
    .moveDown(0.8);
  document.font('Helvetica-Bold').text(context.company.name);
  document
    .font('Helvetica')
    .text(`NIT ${context.company.nit} · Vigencia ${context.cycle.year}`)
    .text(
      `${context.applicability.employeeCount} trabajadores · Riesgo ${romanRisk(context.applicability.riskClass)}`,
    )
    .moveDown();
  const counts = assessmentCounts(context.assessments);
  document
    .font('Helvetica-Bold')
    .fontSize(11)
    .text(
      `${counts.compliant} cumple · ${counts.nonCompliant} no cumple · ${counts.notEvaluated} sin evaluar`,
    )
    .moveDown(0.8);
}

function writeStandardReview(
  document: PDFKit.PDFDocument,
  standard: (typeof ARTICLE_NINE_STANDARDS)[number],
  assessment?: StandardAssessment,
): void {
  document
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .text(`${standard.number}. ${standard.name}`);
  document.font('Helvetica').fontSize(9).text(assessmentStateLine(assessment));
  for (const line of assessmentDetailLines(assessment)) {
    document.text(line);
  }
  document.text(evidenceReviewLine(assessment?.selectedEvidence || []));
  document.moveDown(0.65);
}

function assessmentStateLine(assessment?: StandardAssessment): string {
  return `Preparación: ${preparationLabel(assessment?.preparationStatus)} · Autoevaluación: ${assessmentLabel(assessment?.selfAssessmentStatus)}`;
}

function assessmentDetailLines(assessment?: StandardAssessment): string[] {
  if (!assessment) return [];
  const lines: string[] = [];
  if (assessment.responsibleNameSnapshot) {
    lines.push(`Responsable: ${assessment.responsibleNameSnapshot}`);
  }
  if (assessment.reviewedAt) {
    lines.push(`Revisado: ${assessment.reviewedAt.toISOString().slice(0, 10)}`);
  }
  if (assessment.observation) {
    lines.push(`Observación: ${assessment.observation}`);
  }
  return lines;
}

function evidenceReviewLine(evidence: SelectedEvidenceSnapshot[]): string {
  if (evidence.length === 0) {
    return 'Evidencias exactas: ninguna seleccionada.';
  }
  return `Evidencias exactas: ${evidence.map((item) => `${item.originalName} v${item.version} · SHA-256 ${item.contentHash}`).join(' | ')}`;
}

function exportManifest(context: ComplianceExportContext) {
  const selectedByCode = new Map<string, SelectedExportEvidence[]>();
  for (const evidence of context.selected) {
    let current = selectedByCode.get(evidence.standardCode);
    if (!current) {
      current = [];
      selectedByCode.set(evidence.standardCode, current);
    }
    current.push(evidence);
  }
  return {
    format_version: 1,
    generated_at: new Date().toISOString(),
    company: {
      id: context.company.id,
      name: context.company.name,
      nit: context.company.nit,
    },
    scope: { year: context.cycle.year, article: 9, standard_count: 21 },
    standards: ARTICLE_NINE_STANDARDS.map((standard) =>
      manifestStandard(standard, selectedByCode.get(standard.code)),
    ),
  };
}

function manifestStandard(
  standard: (typeof ARTICLE_NINE_STANDARDS)[number],
  evidence: SelectedExportEvidence[] | undefined,
) {
  return {
    code: standard.code,
    number: standard.number,
    name: standard.name,
    evidence: evidence
      ? evidence.map((item) => ({
          archive_path: item.archivePath,
          version_id: item.snapshot.versionId,
          document_id: item.snapshot.documentId,
          original_name: item.snapshot.originalName,
          version: item.snapshot.version,
          classification: item.snapshot.classification,
          sha256: item.snapshot.contentHash,
        }))
      : [],
  };
}

function uniqueVersions(
  selected: SelectedExportEvidence[],
): SelectedExportEvidence[] {
  return [...new Map(selected.map((item) => [item.version.id, item])).values()];
}

function archivePath(version: EvidenceVersion): string {
  return `evidencias/${version.id.slice(0, 8)}_v${version.versionNumber}_${safeFileName(version.originalName)}`;
}

function safeFileName(value: string): string {
  const cleaned = value
    .normalize('NFC')
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\p{Cc}/gu, '-')
    .replace(/\.{2,}/g, '.')
    .trim();
  return cleaned || 'evidencia';
}

function assessmentCounts(assessments: StandardAssessment[]) {
  return {
    compliant: assessments.filter(
      (item) =>
        item.selfAssessmentStatus === StandardSelfAssessmentStatus.COMPLIANT,
    ).length,
    nonCompliant: assessments.filter(
      (item) =>
        item.selfAssessmentStatus ===
        StandardSelfAssessmentStatus.NON_COMPLIANT,
    ).length,
    notEvaluated:
      ARTICLE_NINE_STANDARDS.length -
      assessments.filter(
        (item) =>
          item.selfAssessmentStatus !==
          StandardSelfAssessmentStatus.NOT_EVALUATED,
      ).length,
  };
}

function preparationLabel(status?: StandardPreparationStatus): string {
  return statusLabel(status, PREPARATION_LABELS, 'Sin iniciar');
}

function assessmentLabel(status?: StandardSelfAssessmentStatus): string {
  return statusLabel(status, ASSESSMENT_LABELS, 'Sin evaluar');
}

function statusLabel<T extends string>(
  status: T | undefined,
  labels: Partial<Record<T, string>>,
  fallback: string,
): string {
  return (status && labels[status]) || fallback;
}

function romanRisk(riskClass: number): string {
  const label = RISK_LABELS[riskClass];
  return label ? label : String(riskClass);
}

const PREPARATION_LABELS: Partial<Record<StandardPreparationStatus, string>> = {
  [StandardPreparationStatus.READY_FOR_REVIEW]: 'Lista para evaluar',
  [StandardPreparationStatus.IN_PROGRESS]: 'En preparación',
};

const ASSESSMENT_LABELS: Partial<Record<StandardSelfAssessmentStatus, string>> =
  {
    [StandardSelfAssessmentStatus.COMPLIANT]: 'Cumple',
    [StandardSelfAssessmentStatus.NON_COMPLIANT]: 'No cumple',
    [StandardSelfAssessmentStatus.NOT_APPLICABLE]: 'No aplica',
  };

const RISK_LABELS: Readonly<Record<number, string>> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
};
