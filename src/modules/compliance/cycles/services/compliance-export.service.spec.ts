import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { AuditEvent } from '@modules/evidence/entities/audit-event.entity';
import { EvidenceDocument } from '@modules/evidence/entities/evidence-document.entity';
import { EvidenceLink } from '@modules/evidence/entities/evidence-link.entity';
import { EvidenceVersion } from '@modules/evidence/entities/evidence-version.entity';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Readable } from 'node:stream';
import { inflateRawSync } from 'node:zlib';
import { Repository } from 'typeorm';
import { ComplianceApplicabilityVersion } from '../entities/compliance-applicability-version.entity';
import { ComplianceCycle } from '../entities/compliance-cycle.entity';
import { StandardAssessment } from '../entities/standard-assessment.entity';
import {
  StandardPreparationStatus,
  StandardSelfAssessmentStatus,
} from '../types/compliance-cycle.types';
import { ComplianceExportService } from './compliance-export.service';

describe('ComplianceExportService', () => {
  const companyId = '9baef0cb-d95f-4a8b-a869-a2110f8797a9';
  const actorId = '01431dce-9d75-4034-b6c5-a7de7df18d50';
  const versionId = '8fd2c871-c747-4de7-8ac8-6ac642ab7627';
  let assessments: StandardAssessment[];
  let evidenceVersions: EvidenceVersion[];
  let downloadVersion: jest.Mock;
  let companyFindOne: jest.Mock;
  let evidenceFind: jest.Mock;
  let auditSave: jest.Mock;
  let service: ComplianceExportService;

  beforeEach(() => {
    const company = Object.assign(new Company(), {
      id: companyId,
      name: 'Empresa Segura SAS',
      nit: '900123456-7',
    });
    const cycle = Object.assign(new ComplianceCycle(), {
      id: '00d6838e-cc6d-4ae7-b24f-24112dbed420',
      companyId,
      year: 2026,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });
    const applicability = Object.assign(new ComplianceApplicabilityVersion(), {
      id: '9e5750c4-24ca-4b5e-9165-e966cfb081d6',
      cycleId: cycle.id,
      companyId,
      version: 1,
      employeeCount: 24,
      riskClass: 2,
      applicableArticle: 9,
      applicableStandardCount: 21,
      effectiveFrom: new Date('2026-01-01T05:00:00.000Z'),
      effectiveTo: null,
    });
    assessments = [assessment('ART9-01'), assessment('ART9-02')];
    const link = Object.assign(new EvidenceLink(), {
      companyId,
      standardCode: 'ART9-01',
      targetType: EvidenceTargetType.STANDARD,
    });
    const document = Object.assign(new EvidenceDocument(), {
      id: '90bfbc95-d264-4892-b41a-89c64edbf284',
      companyId,
      validityYear: 2026,
      classification: 'designacion_sst',
      sensitivity: EvidenceSensitivity.INTERNAL,
      links: [link],
    });
    evidenceVersions = [
      Object.assign(new EvidenceVersion(), {
        id: versionId,
        documentId: document.id,
        versionNumber: 3,
        originalName: 'designación SST.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 16,
        contentHash: 'a'.repeat(64),
        document,
      }),
    ];
    assessments[0].selectedEvidence = [selectedEvidence()];

    const cycleRepository = {
      findOne: jest.fn(async () => cycle),
    };
    const assessmentRepository = {
      find: jest.fn(async () => assessments),
    };
    const applicabilityRepository = {
      findOne: jest.fn(async () => applicability),
    };
    companyFindOne = jest.fn(async () => company);
    const companyRepository = { findOne: companyFindOne };
    evidenceFind = jest.fn(async () => evidenceVersions);
    const evidenceVersionRepository = { find: evidenceFind };
    auditSave = jest.fn(async (value) => value);
    const auditRepository = {
      create: jest.fn((value) => Object.assign(new AuditEvent(), value)),
      save: auditSave,
    };
    downloadVersion = jest.fn(async () => ({
      evidence: { id: versionId },
      content: Buffer.from('%PDF-1.7 evidence'),
    }));

    service = new ComplianceExportService(
      cycleRepository as unknown as Repository<ComplianceCycle>,
      assessmentRepository as unknown as Repository<StandardAssessment>,
      applicabilityRepository as unknown as Repository<ComplianceApplicabilityVersion>,
      companyRepository as unknown as Repository<Company>,
      evidenceVersionRepository as unknown as Repository<EvidenceVersion>,
      auditRepository as unknown as Repository<AuditEvent>,
      { downloadVersion } as unknown as EvidenceService,
    );
  });

  it('generates a real review PDF for the complete Article 9 catalog', async () => {
    assessments[1].preparationStatus = StandardPreparationStatus.IN_PROGRESS;
    assessments[1].selfAssessmentStatus =
      StandardSelfAssessmentStatus.NON_COMPLIANT;
    assessments.push(assessment('ART9-03'));
    assessments[2].selfAssessmentStatus =
      StandardSelfAssessmentStatus.NOT_EVALUATED;
    const file = await service.reviewPdf(companyId, actorId, 2026, [
      EvidenceTargetType.STANDARD,
    ]);
    const content = await streamToBuffer(file.stream);

    expect(file.fileName).toBe('revision-articulo-9-2026.pdf');
    expect(file.mimeType).toBe('application/pdf');
    expect(content.subarray(0, 5).toString()).toBe('%PDF-');
    expect(content.length).toBeGreaterThan(1000);
    const text = pdfText(content);
    expect(text).toContain('Revisión de estándares mínimos');
    expect(text).toContain('Empresa Segura SAS');
    expect(text).toContain('24 trabajadores · Riesgo II');
    expect(text).toContain('1 cumple · 1 no cumple · 19 sin evaluar');
    expect(text).toContain(
      'Preparación: En preparación · Autoevaluación: No cumple',
    );
    expect(text).toContain('Responsable: Ana Pérez');
    expect(text).toContain('Revisado: 2026-12-19');
    expect(text).toContain(`SHA-256 ${'a'.repeat(64)}`);
    expect(text).toContain('21. Revisión por la alta dirección');
    expect(text).toContain('No constituye certificación automática');
  });

  it('generates the review PDF before evidence has been selected', async () => {
    assessments.forEach((item) => (item.selectedEvidence = []));

    const file = await service.reviewPdf(companyId, actorId, 2026, [
      EvidenceTargetType.STANDARD,
    ]);
    const text = pdfText(await streamToBuffer(file.stream));

    expect(text).toContain('Evidencias exactas: ninguna seleccionada.');
    expect(evidenceFind).not.toHaveBeenCalled();
  });

  it('exports only exact selected versions and downloads a reused version once', async () => {
    assessments[1].selectedEvidence = [selectedEvidence()];
    evidenceVersions[0].document.links.push(
      Object.assign(new EvidenceLink(), {
        companyId,
        standardCode: 'ART9-02',
        targetType: EvidenceTargetType.STANDARD,
      }),
    );

    const file = await service.evidenceZip(companyId, actorId, 2026, [
      EvidenceTargetType.STANDARD,
    ]);
    const content = await streamToBuffer(file.stream);
    const entries = readZipEntries(content);
    const manifest = JSON.parse(entries.get('manifest.json')!.toString()) as {
      format_version: number;
      scope: { year: number; article: number; standard_count: number };
      standards: Array<{
        code: string;
        evidence: Array<{ archive_path: string; sha256: string }>;
      }>;
    };
    const firstEvidence = manifest.standards[0].evidence[0];

    expect(file.fileName).toBe('evidencias-articulo-9-2026.zip');
    expect(file.mimeType).toBe('application/zip');
    expect(content.subarray(0, 2).toString()).toBe('PK');
    expect(manifest.format_version).toBe(1);
    expect(manifest.scope).toEqual({
      year: 2026,
      article: 9,
      standard_count: 21,
    });
    expect(manifest.standards).toHaveLength(21);
    expect(manifest.standards[1].evidence[0].archive_path).toBe(
      firstEvidence.archive_path,
    );
    expect(firstEvidence.sha256).toBe('a'.repeat(64));
    expect(entries.get(firstEvidence.archive_path)?.toString()).toBe(
      '%PDF-1.7 evidence',
    );
    expect(entries.size).toBe(2);
    expect(downloadVersion).toHaveBeenCalledTimes(1);
    expect(downloadVersion).toHaveBeenCalledWith(companyId, actorId, versionId);
    expect(evidenceFind).toHaveBeenCalledWith(
      expect.objectContaining({ relations: { document: { links: true } } }),
    );
    const evidenceQuery = evidenceFind.mock.calls[0][0] as {
      where: { document: { companyId: string; validityYear: number } };
    };
    expect(evidenceQuery.where.document).toEqual(
      expect.objectContaining({ companyId, validityYear: 2026 }),
    );
    expect(auditSave).toHaveBeenCalledWith(
      expect.objectContaining({
        companyId,
        actorId,
        action: 'compliance.evidence_archive.exported',
        safeSummary: expect.objectContaining({
          year: 2026,
          article: 9,
          format: 'zip',
          evidence_count: 1,
        }),
      }),
    );
  });

  it('exports one selected version with a sanitized archive path', async () => {
    evidenceVersions[0].originalName = '../acta<final>?.pdf';
    assessments[0].selectedEvidence[0].originalName = '../acta<final>?.pdf';

    const file = await service.evidenceZip(companyId, actorId, 2026, [
      EvidenceTargetType.STANDARD,
    ]);
    const entries = readZipEntries(await streamToBuffer(file.stream));

    expect([...entries.keys()]).toEqual([
      'manifest.json',
      'evidencias/8fd2c871_v3_.-acta-final--.pdf',
    ]);
  });

  it('rejects the archive when no assessment selected evidence', async () => {
    assessments.forEach((item) => (item.selectedEvidence = []));

    await expect(
      service.evidenceZip(companyId, actorId, 2026, [
        EvidenceTargetType.STANDARD,
      ]),
    ).rejects.toBeInstanceOf(ValidationException);
    expect(downloadVersion).not.toHaveBeenCalled();
  });

  it('rejects an exact version that the current actor cannot access', async () => {
    evidenceVersions[0].document.links[0].targetType =
      EvidenceTargetType.WORK_EVENT_REPORT;

    await expect(
      service.evidenceZip(companyId, actorId, 2026, [
        EvidenceTargetType.STANDARD,
      ]),
    ).rejects.toBeInstanceOf(ValidationException);
    expect(downloadVersion).not.toHaveBeenCalled();
  });

  it('rejects an export when the company no longer exists', async () => {
    companyFindOne.mockResolvedValue(null);

    await expect(
      service.reviewPdf(companyId, actorId, 2026, [
        EvidenceTargetType.STANDARD,
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  function assessment(standardCode: string): StandardAssessment {
    return Object.assign(new StandardAssessment(), {
      id: `${standardCode}-assessment`,
      companyId,
      cycleId: '00d6838e-cc6d-4ae7-b24f-24112dbed420',
      standardCode,
      preparationStatus: StandardPreparationStatus.READY_FOR_REVIEW,
      selfAssessmentStatus: StandardSelfAssessmentStatus.COMPLIANT,
      observation: 'Soporte revisado y aprobado.',
      reviewedAt: new Date('2026-12-19T15:00:00.000Z'),
      responsibleNameSnapshot: 'Ana Pérez',
      selectedEvidence: [],
    });
  }

  function selectedEvidence() {
    return {
      versionId,
      documentId: '90bfbc95-d264-4892-b41a-89c64edbf284',
      originalName: 'designación SST.pdf',
      version: 3,
      contentHash: 'a'.repeat(64),
      classification: 'designacion_sst',
    };
  }
});

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(
      Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array),
    );
  }
  return Buffer.concat(chunks);
}

function pdfText(content: Buffer): string {
  return [...content.toString('latin1').matchAll(/<([0-9a-f]+)>/gi)]
    .map((match) => Buffer.from(match[1], 'hex').toString('latin1'))
    .join('');
}

function readZipEntries(content: Buffer): Map<string, Buffer> {
  const end = content.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = content.readUInt16LE(end + 10);
  let cursor = content.readUInt32LE(end + 16);
  const entries = new Map<string, Buffer>();
  for (let index = 0; index < count; index += 1) {
    const method = content.readUInt16LE(cursor + 10);
    const compressedSize = content.readUInt32LE(cursor + 20);
    const nameLength = content.readUInt16LE(cursor + 28);
    const extraLength = content.readUInt16LE(cursor + 30);
    const commentLength = content.readUInt16LE(cursor + 32);
    const localOffset = content.readUInt32LE(cursor + 42);
    const name = content
      .subarray(cursor + 46, cursor + 46 + nameLength)
      .toString();
    const localNameLength = content.readUInt16LE(localOffset + 26);
    const localExtraLength = content.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = content.subarray(dataStart, dataStart + compressedSize);
    entries.set(name, method === 8 ? inflateRawSync(compressed) : compressed);
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}
