import { NotFoundException } from '@common/exceptions/not-found.exception';
import { DataSource, Repository } from 'typeorm';
import { AuditEvent } from './entities/audit-event.entity';
import { EvidenceDocument } from './entities/evidence-document.entity';
import { EvidenceLink } from './entities/evidence-link.entity';
import { EvidenceVersion } from './entities/evidence-version.entity';
import { EvidenceService } from './evidence.service';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from './types/evidence.types';
import { PrivateStoragePort } from '../compliance/storage/private-storage.port';

describe('EvidenceService', () => {
  const companyId = '46d789c5-a737-4f23-853f-45a49a672c1a';
  const otherCompanyId = '316c9873-18f5-41c2-b0f2-a48c82c30bee';
  const actorId = 'df1ab929-fd8c-4b9b-997c-c8ddd77d89b7';
  const targetId = 'fbec1623-b8b6-4c43-a548-b165fd67bd49';

  let documents: EvidenceDocument[];
  let versions: EvidenceVersion[];
  let links: EvidenceLink[];
  let audits: AuditEvent[];
  let storedFiles: Map<string, Buffer>;
  let service: EvidenceService;

  beforeEach(() => {
    documents = [];
    versions = [];
    links = [];
    audits = [];
    storedFiles = new Map();

    const documentRepository = repositoryFor(documents, EvidenceDocument);
    const versionRepository = repositoryFor(versions, EvidenceVersion);
    const linkRepository = repositoryFor(links, EvidenceLink);
    const auditRepository = repositoryFor(audits, AuditEvent);
    const manager = {
      getRepository: jest.fn((entity) => {
        if (entity === EvidenceDocument) return documentRepository;
        if (entity === EvidenceVersion) return versionRepository;
        if (entity === EvidenceLink) return linkRepository;
        if (entity === AuditEvent) return auditRepository;
        throw new Error('Unexpected repository');
      }),
    };
    const dataSource = {
      transaction: jest.fn(async (callback) => callback(manager)),
    };
    const storage = {
      save: jest.fn(async ({ tenantId, content }) => {
        const key = `${tenantId}/file-${storedFiles.size + 1}.pdf`;
        storedFiles.set(key, content);
        return { key };
      }),
      read: jest.fn(async (key: string) => {
        const content = storedFiles.get(key);
        if (!content) throw new Error('Missing file');
        return content;
      }),
      remove: jest.fn(async (key: string) => {
        storedFiles.delete(key);
      }),
    };

    service = new EvidenceService(
      documentRepository as unknown as Repository<EvidenceDocument>,
      versionRepository as unknown as Repository<EvidenceVersion>,
      linkRepository as unknown as Repository<EvidenceLink>,
      auditRepository as unknown as Repository<AuditEvent>,
      dataSource as unknown as DataSource,
      storage as unknown as PrivateStoragePort,
    );
  });

  it('creates immutable versions under one logical document', async () => {
    const first = await service.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: 2026,
      classification: 'execution_support',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: {
        type: EvidenceTargetType.CONTROL_MEASURE,
        id: targetId,
      },
      file: pdfFile('first.pdf', 'first version'),
    });
    const second = await service.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: 2026,
      classification: 'execution_support',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: {
        type: EvidenceTargetType.CONTROL_MEASURE,
        id: targetId,
      },
      file: pdfFile('replacement.pdf', 'second version'),
    });

    expect(documents).toHaveLength(1);
    expect(versions).toHaveLength(2);
    expect(first.version).toBe(1);
    expect(second.version).toBe(2);
    expect(second.documentId).toBe(first.documentId);
    expect(documents[0].currentVersionId).toBe(second.id);
    expect(versions[0].storageKey).not.toBe(versions[1].storageKey);

    const history = await service.listDomainEvidence(
      companyId,
      EvidenceTargetType.CONTROL_MEASURE,
      [targetId],
    );
    expect(history.map((item) => [item.version, item.isCurrent])).toEqual([
      [2, true],
      [1, false],
    ]);
  });

  it('starts a new logical document when the applicable article changes', async () => {
    const base = {
      companyId,
      actorId,
      validityYear: 2026,
      classification: 'designation',
      sensitivity: EvidenceSensitivity.RESTRICTED,
      target: {
        type: EvidenceTargetType.RESPONSIBLE_SST,
        id: companyId,
      },
    };
    const articleThree = await service.saveDomainEvidence({
      ...base,
      standardCodes: ['ART3-01'],
      file: pdfFile('article-3.pdf', 'article three'),
    });
    const articleNine = await service.saveDomainEvidence({
      ...base,
      standardCodes: ['ART9-01'],
      file: pdfFile('article-9.pdf', 'article nine'),
    });

    expect(documents).toHaveLength(2);
    expect(articleThree.documentId).not.toBe(articleNine.documentId);
    expect(versions.map((version) => version.versionNumber)).toEqual([1, 1]);
    expect(
      links
        .filter((link) => link.standardCode)
        .map((link) => link.standardCode),
    ).toEqual(['ART3-01', 'ART9-01']);
  });

  it('rejects a download from another company and does not read the file', async () => {
    const saved = await service.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: 2026,
      classification: 'designation',
      sensitivity: EvidenceSensitivity.RESTRICTED,
      target: {
        type: EvidenceTargetType.RESPONSIBLE_SST,
        id: companyId,
      },
      file: pdfFile('designation.pdf', 'private'),
    });

    await expect(
      service.downloadVersion(otherCompanyId, actorId, saved.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(service['storage'].read).not.toHaveBeenCalled();
  });

  it('audits uploads and authorized downloads without file contents', async () => {
    const saved = await service.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: 2026,
      classification: 'medical_certificate',
      sensitivity: EvidenceSensitivity.MEDICAL,
      target: {
        type: EvidenceTargetType.MEDICAL_EVALUATION,
        id: targetId,
      },
      file: pdfFile('certificate.pdf', 'sensitive body'),
    });

    await service.downloadVersion(companyId, actorId, saved.id);

    expect(audits.map((event) => event.action)).toEqual([
      'evidence.version.created',
      'evidence.version.downloaded',
    ]);
    expect(JSON.stringify(audits)).not.toContain('sensitive body');
  });

  it('does not expose medical domain files through the generic standard download', async () => {
    const saved = await service.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: 2026,
      classification: 'medical_certificate',
      sensitivity: EvidenceSensitivity.MEDICAL,
      target: {
        type: EvidenceTargetType.MEDICAL_EVALUATION,
        id: targetId,
      },
      standardCodes: ['ART9-12'],
      file: pdfFile('certificate.pdf', 'sensitive body'),
    });
    documents[0].links = links;
    versions[0].document = documents[0];

    await expect(
      service.downloadStandardVersion(companyId, actorId, saved.id, [
        EvidenceTargetType.MEDICAL_EVALUATION,
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('requires the domain target to be explicitly authorized for a standard download', async () => {
    const saved = await service.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: 2026,
      classification: 'arl_support',
      sensitivity: EvidenceSensitivity.RESTRICTED,
      target: {
        type: EvidenceTargetType.RISK_MATRIX_ARL,
        id: targetId,
      },
      standardCodes: ['ART9-16'],
      file: pdfFile('arl.pdf', 'support'),
    });
    documents[0].links = links;
    versions[0].document = documents[0];

    await expect(
      service.downloadStandardVersion(companyId, actorId, saved.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.downloadStandardVersion(companyId, actorId, saved.id, [
        EvidenceTargetType.RISK_MATRIX_ARL,
      ]),
    ).resolves.toEqual(
      expect.objectContaining({ content: expect.any(Buffer) }),
    );
  });

  it('configures an authorized evidence deadline without replacing its file version', async () => {
    const saved = await service.createStandardEvidence({
      companyId,
      actorId,
      standardCode: 'ART9-07',
      validityYear: 2026,
      classification: 'signed_policy',
      file: pdfFile('policy.pdf', 'signed'),
    });

    const result = await service.updateDocumentVigency({
      companyId,
      actorId,
      documentId: saved.documentId,
      allowedTargetTypes: [EvidenceTargetType.STANDARD],
      validFrom: '2026-01-01',
      validUntil: '2027-01-10',
      reviewDueOn: null,
      validitySource: 'Documento aprobado por la empresa',
      warningDays: 30,
    });

    expect(result).toEqual(
      expect.objectContaining({
        validUntil: '2027-01-10',
        validitySource: 'Documento aprobado por la empresa',
        vigency: expect.objectContaining({ state: 'due_soon' }),
      }),
    );
    expect(versions).toHaveLength(1);
    expect(audits.at(-1)?.action).toBe('evidence.vigency.updated');
  });
});

function pdfFile(originalname: string, body: string) {
  const buffer = Buffer.from(`%PDF-1.7\n${body}`);
  return {
    originalname,
    mimetype: 'application/pdf',
    size: buffer.length,
    buffer,
  };
}

function repositoryFor<T extends { id: string }>(
  records: T[],
  Entity: new () => T,
) {
  return {
    findOne: jest.fn(
      async ({ where }) =>
        records.find((record) => matches(record, where)) ?? null,
    ),
    find: jest.fn(async ({ where } = {}) =>
      where ? records.filter((record) => matches(record, where)) : records,
    ),
    create: jest.fn((value) => Object.assign(new Entity(), value)),
    save: jest.fn(async (value: T) => {
      const now = new Date('2026-12-04T15:00:00.000Z');
      Object.assign(value, {
        createdAt: value['createdAt'] ?? now,
        updatedAt: now,
        deletedAt: null,
      });
      const index = records.findIndex((record) => record.id === value.id);
      if (index >= 0) records[index] = value;
      else records.push(value);
      if (Entity === EvidenceVersion) {
        const version = value as unknown as EvidenceVersion;
        version.document.versions = records.filter(
          (item) =>
            (item as unknown as EvidenceVersion).documentId ===
            version.documentId,
        ) as unknown as EvidenceVersion[];
      }
      if (Entity === EvidenceLink) {
        const link = value as unknown as EvidenceLink;
        link.document.links = records.filter(
          (item) =>
            (item as unknown as EvidenceLink).documentId === link.documentId,
        ) as unknown as EvidenceLink[];
      }
      return value;
    }),
  };
}

function matches(record: object, where: object): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'document' && value && typeof value === 'object') {
      const document = (record as EvidenceVersion).document;
      return document ? matches(document, value) : false;
    }
    if (value && typeof value === 'object' && '_type' in value) {
      const operator = value as { _type: string; _value: unknown };
      if (operator._type === 'isNull') return record[key] === null;
      if (operator._type === 'in') {
        return (operator._value as unknown[]).includes(record[key]);
      }
    }
    return record[key] === value;
  });
}
