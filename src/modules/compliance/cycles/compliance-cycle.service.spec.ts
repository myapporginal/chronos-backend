import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { ApplicabilityService } from '@modules/organization-structure/companies/services/applicability.service';
import { EvidenceDocument } from '@modules/evidence/entities/evidence-document.entity';
import { EvidenceLink } from '@modules/evidence/entities/evidence-link.entity';
import { EvidenceVersion } from '@modules/evidence/entities/evidence-version.entity';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { DataSource, Not, Repository } from 'typeorm';
import { ComplianceCycleService } from './compliance-cycle.service';
import { ComplianceApplicabilityVersion } from './entities/compliance-applicability-version.entity';
import { ComplianceCycle } from './entities/compliance-cycle.entity';
import { StandardAssessmentHistory } from './entities/standard-assessment-history.entity';
import { StandardAssessment } from './entities/standard-assessment.entity';
import { StandardResponsibilityHistory } from './entities/standard-responsibility-history.entity';
import {
  StandardPreparationStatus,
  StandardSelfAssessmentStatus,
} from './types/compliance-cycle.types';

describe('ComplianceCycleService', () => {
  const company = Object.assign(new Company(), {
    id: '9baef0cb-d95f-4a8b-a869-a2110f8797a9',
    employeeCount: 20,
    riskClass: 2,
    createdAt: new Date('2025-04-02T12:00:00.000Z'),
  });
  const userId = '01431dce-9d75-4034-b6c5-a7de7df18d50';

  let cycle: ComplianceCycle | null;
  let versions: ComplianceApplicabilityVersion[];
  let assessments: StandardAssessment[];
  let history: StandardAssessmentHistory[];
  let responsibilityHistory: StandardResponsibilityHistory[];
  let evidenceVersions: EvidenceVersion[];
  let evidenceLinks: EvidenceLink[];
  let employees: Employee[];
  let assessmentSave: jest.Mock;
  let historySave: jest.Mock;
  let evidenceVersionFind: jest.Mock;
  let evidenceLinkFind: jest.Mock;
  let employeeFind: jest.Mock;
  let service: ComplianceCycleService;

  beforeEach(() => {
    cycle = null;
    versions = [];
    assessments = [];
    history = [];
    responsibilityHistory = [];
    const evidenceDocument = Object.assign(new EvidenceDocument(), {
      id: '90bfbc95-d264-4892-b41a-89c64edbf284',
      companyId: company.id,
      validityYear: 2026,
      classification: 'signed_policy',
      sensitivity: EvidenceSensitivity.INTERNAL,
      currentVersionId: '8fd2c871-c747-4de7-8ac8-6ac642ab7627',
      currentContentHash: 'a'.repeat(64),
      validFrom: '2026-01-01',
      validUntil: '2026-12-31',
      reviewDueOn: null,
      validitySource: 'Documento aprobado',
      warningDays: 30,
      links: [],
    });
    evidenceLinks = [
      Object.assign(new EvidenceLink(), {
        id: 'bda94f55-f400-4871-b7d5-c4bc7eb10d73',
        companyId: company.id,
        documentId: evidenceDocument.id,
        standardCode: 'ART9-07',
        targetType: EvidenceTargetType.SST_POLICY_VERSION,
        targetId: '6064b089-272c-435a-9ea5-e938bca853ee',
        contextKey: null,
        document: evidenceDocument,
      }),
    ];
    evidenceDocument.links = evidenceLinks;
    evidenceVersions = [
      Object.assign(new EvidenceVersion(), {
        id: evidenceDocument.currentVersionId,
        documentId: evidenceDocument.id,
        versionNumber: 2,
        originalName: 'politica-firmada.pdf',
        contentHash: 'a'.repeat(64),
        document: evidenceDocument,
      }),
    ];
    employees = [
      Object.assign(new Employee(), {
        id: '11a041c5-25d0-466d-97c5-69807212e61f',
        firstName: 'Ana',
        lastName: 'Pérez',
        isActive: true,
        workCenter: { companyId: company.id },
      }),
      Object.assign(new Employee(), {
        id: '860c1f7d-f290-4330-a25c-97112d722a8a',
        firstName: 'Luis',
        lastName: 'Rojas',
        isActive: true,
        workCenter: { companyId: company.id },
      }),
      Object.assign(new Employee(), {
        id: 'd4bcce87-20b8-4892-8bcf-9c68b88ce9bd',
        firstName: 'Marta',
        lastName: 'Inactiva',
        isActive: false,
        workCenter: { companyId: company.id },
      }),
    ];
    company.employeeCount = 20;
    company.riskClass = 2;

    const stamp = <T extends object>(entity: T): T =>
      Object.assign(entity, {
        createdAt: new Date('2026-01-02T12:00:00.000Z'),
        updatedAt: new Date('2026-01-02T12:00:00.000Z'),
        deletedAt: null,
      });

    const cycleRepository = {
      findOne: jest.fn(async ({ where }) =>
        cycle &&
        cycle.companyId === where.companyId &&
        cycle.year === where.year
          ? cycle
          : null,
      ),
      create: jest.fn((value) => Object.assign(new ComplianceCycle(), value)),
      save: jest.fn(async (value) => {
        cycle = stamp(value as ComplianceCycle);
        return cycle;
      }),
    };
    const versionRepository = {
      findOne: jest.fn(
        async () =>
          versions.find((version) => version.effectiveTo === null) ?? null,
      ),
      find: jest.fn(async () =>
        [...versions].sort((a, b) => a.version - b.version),
      ),
      create: jest.fn((value) =>
        Object.assign(new ComplianceApplicabilityVersion(), value),
      ),
      save: jest.fn(async (value) => {
        const entity = stamp(value as ComplianceApplicabilityVersion);
        const index = versions.findIndex((version) => version.id === entity.id);
        if (index >= 0) versions[index] = entity;
        else versions.push(entity);
        return entity;
      }),
    };
    assessmentSave = jest.fn(async (value) => {
      const values = Array.isArray(value) ? value : [value];
      for (const item of values) {
        const entity = stamp(item as StandardAssessment);
        const index = assessments.findIndex(
          (assessment) => assessment.id === entity.id,
        );
        if (index >= 0) assessments[index] = entity;
        else assessments.push(entity);
      }
      return value;
    });
    const assessmentRepository = {
      findOne: jest.fn(async ({ where }) =>
        assessments.find(
          (assessment) => assessment.standardCode === where.standardCode,
        ),
      ),
      find: jest.fn(async () => assessments),
      create: jest.fn((value) =>
        Object.assign(new StandardAssessment(), value),
      ),
      save: assessmentSave,
    };
    historySave = jest.fn(async (value) => {
      const values = Array.isArray(value) ? value : [value];
      history.push(...(values as StandardAssessmentHistory[]));
      return value;
    });
    const historyRepository = {
      create: jest.fn((value) =>
        Object.assign(new StandardAssessmentHistory(), value),
      ),
      save: historySave,
    };
    const responsibilityHistoryRepository = {
      create: jest.fn((value) =>
        Object.assign(new StandardResponsibilityHistory(), value),
      ),
      save: jest.fn(async (value) => {
        responsibilityHistory.push(value as StandardResponsibilityHistory);
        return value;
      }),
    };
    evidenceVersionFind = jest.fn(async ({ where }) => {
      const requestedIds = where.id?._value as string[] | undefined;
      return evidenceVersions.filter((version) =>
        requestedIds?.includes(version.id),
      );
    });
    const evidenceVersionRepository = {
      find: evidenceVersionFind,
    };
    evidenceLinkFind = jest.fn(async () => evidenceLinks);
    const evidenceLinkRepository = {
      find: evidenceLinkFind,
    };
    employeeFind = jest.fn(async ({ where }) => {
      const requestedIds = where.id?._value as string[] | undefined;
      return employees.filter(
        (employee) =>
          (!requestedIds || requestedIds.includes(employee.id)) &&
          employee.isActive === where.isActive &&
          (!where.workCenter ||
            employee.workCenter.companyId === where.workCenter.companyId),
      );
    });
    const employeeRepository = {
      find: employeeFind,
    };
    const companyRepository = {
      findOne: jest.fn(async () => company),
    };
    const manager = {
      getRepository: jest.fn((entity) => {
        if (entity === ComplianceCycle) return cycleRepository;
        if (entity === ComplianceApplicabilityVersion) return versionRepository;
        if (entity === StandardAssessment) return assessmentRepository;
        if (entity === StandardAssessmentHistory) return historyRepository;
        if (entity === StandardResponsibilityHistory)
          return responsibilityHistoryRepository;
        if (entity === Employee) return employeeRepository;
        if (entity === EvidenceVersion) return evidenceVersionRepository;
        if (entity === EvidenceLink) return evidenceLinkRepository;
        throw new Error('Unexpected repository');
      }),
    };
    const dataSource = {
      transaction: jest.fn(async (callback) => callback(manager)),
    };

    service = new ComplianceCycleService(
      companyRepository as unknown as Repository<Company>,
      cycleRepository as unknown as Repository<ComplianceCycle>,
      versionRepository as unknown as Repository<ComplianceApplicabilityVersion>,
      assessmentRepository as unknown as Repository<StandardAssessment>,
      employeeRepository as unknown as Repository<Employee>,
      evidenceVersionRepository as unknown as Repository<EvidenceVersion>,
      evidenceLinkRepository as unknown as Repository<EvidenceLink>,
      new ApplicabilityService(),
      dataSource as unknown as DataSource,
    );
  });

  it('creates one annual cycle and exactly 21 Article 9 assessments', async () => {
    const result = await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-03-10T14:00:00.000Z'),
    );

    expect(result.year).toBe(2026);
    expect(result.start_date).toBe('2026-01-01');
    expect(result.current_applicability.applicable_article).toBe(9);
    expect(result.assessments).toHaveLength(21);
    expect(
      new Set(result.assessments.map((assessment) => assessment.standard_code))
        .size,
    ).toBe(21);
  });

  it('versions a changed applicability without deleting existing assessments', async () => {
    await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-03-10T14:00:00.000Z'),
    );
    company.employeeCount = 51;

    const result = await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-06-01T15:00:00.000Z'),
    );

    expect(result.applicability_history).toHaveLength(2);
    expect(result.applicability_history[0].effective_to).not.toBeNull();
    expect(result.current_applicability.applicable_article).toBe(16);
    expect(result.assessments).toHaveLength(21);
  });

  it('updates one assessment and preserves the previous value in immutable history', async () => {
    await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-03-10T14:00:00.000Z'),
    );

    const result = await service.updateAssessment(
      company.id,
      userId,
      'ART9-02',
      {
        selfAssessmentStatus: StandardSelfAssessmentStatus.NON_COMPLIANT,
        observation: 'Falta aprobar el presupuesto.',
      },
      new Date('2026-03-11T14:00:00.000Z'),
    );

    const assessment = result.assessments.find(
      (item) => item.standard_code === 'ART9-02',
    );
    expect(assessment).toEqual(
      expect.objectContaining({
        preparation_status: StandardPreparationStatus.NOT_STARTED,
        self_assessment_status: StandardSelfAssessmentStatus.NON_COMPLIANT,
        observation: 'Falta aprobar el presupuesto.',
      }),
    );
    expect(history).toHaveLength(1);
    expect(history[0].previousPreparationStatus).toBe(
      StandardPreparationStatus.NOT_STARTED,
    );
  });

  it('freezes the exact evidence version selected for a compliant assessment', async () => {
    await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-03-10T14:00:00.000Z'),
    );

    const result = await service.updateAssessment(
      company.id,
      userId,
      'ART9-07',
      {
        selfAssessmentStatus: StandardSelfAssessmentStatus.COMPLIANT,
        observation: 'Revisión completada.',
        evidenceVersionIds: [evidenceVersions[0].id],
      },
      new Date('2026-03-11T14:00:00.000Z'),
    );

    expect(
      result.assessments.find((item) => item.standard_code === 'ART9-07')
        ?.selected_evidence,
    ).toEqual([
      {
        version_id: evidenceVersions[0].id,
        document_id: evidenceVersions[0].documentId,
        original_name: 'politica-firmada.pdf',
        version: 2,
        content_hash: 'a'.repeat(64),
        classification: 'signed_policy',
      },
    ]);
    expect(history[0].newSelectedEvidence).toEqual(
      assessments.find((item) => item.standardCode === 'ART9-07')
        ?.selectedEvidence,
    );
    expect(evidenceVersionFind).toHaveBeenCalledWith(
      expect.objectContaining({ relations: { document: { links: true } } }),
    );
  });

  it('rejects evidence that is not linked to the assessed standard', async () => {
    await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-03-10T14:00:00.000Z'),
    );

    await expect(
      service.updateAssessment(company.id, userId, 'ART9-08', {
        selfAssessmentStatus: StandardSelfAssessmentStatus.COMPLIANT,
        observation: null,
        evidenceVersionIds: [evidenceVersions[0].id],
      }),
    ).rejects.toThrow('Los datos enviados contienen errores');
  });

  it('synchronizes preparation calculated by the modules and keeps its history', async () => {
    await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-03-10T14:00:00.000Z'),
    );

    assessmentSave.mockClear();
    historySave.mockClear();
    const result = await service.synchronizePreparation(
      company.id,
      userId,
      2026,
      new Map([
        ['ART9-01', StandardPreparationStatus.READY_FOR_REVIEW],
        ['ART9-02', StandardPreparationStatus.IN_PROGRESS],
      ]),
    );

    expect(
      result.assessments.find((item) => item.standard_code === 'ART9-01')
        ?.preparation_status,
    ).toBe(StandardPreparationStatus.READY_FOR_REVIEW);
    expect(history).toHaveLength(2);
    expect(history[0].previousSelfAssessmentStatus).toBe(
      StandardSelfAssessmentStatus.NOT_EVALUATED,
    );
    expect(history[0].newSelfAssessmentStatus).toBe(
      StandardSelfAssessmentStatus.NOT_EVALUATED,
    );
    expect(historySave).toHaveBeenCalledTimes(1);
    expect(assessmentSave).toHaveBeenCalledTimes(1);
    expect(historySave.mock.calls[0][0]).toHaveLength(2);
    expect(assessmentSave.mock.calls[0][0]).toHaveLength(2);

    historySave.mockClear();
    assessmentSave.mockClear();
    await service.synchronizePreparation(
      company.id,
      userId,
      2026,
      new Map([
        ['ART9-01', StandardPreparationStatus.READY_FOR_REVIEW],
        ['ART9-02', StandardPreparationStatus.IN_PROGRESS],
      ]),
    );

    expect(historySave).not.toHaveBeenCalled();
    expect(assessmentSave).not.toHaveBeenCalled();

    await service.synchronizePreparation(
      company.id,
      userId,
      2026,
      new Map([
        ['ART9-01', StandardPreparationStatus.IN_PROGRESS],
        ['ART9-02', StandardPreparationStatus.IN_PROGRESS],
      ]),
    );

    expect(historySave).toHaveBeenCalledWith([
      expect.any(StandardAssessmentHistory),
    ]);
    expect(assessmentSave).toHaveBeenCalledWith([
      expect.any(StandardAssessment),
    ]);
  });

  it('scopes evidence reads to the tenant, year and non-medical documents', async () => {
    await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-03-10T14:00:00.000Z'),
    );

    const evidenceQuery = evidenceLinkFind.mock.calls.at(-1)?.[0] as {
      where: {
        companyId: string;
        document: { validityYear: number; sensitivity: unknown };
      };
      relations: { document: boolean };
    };

    expect(evidenceQuery.where.companyId).toBe(company.id);
    expect(evidenceQuery.where.document.validityYear).toBe(2026);
    expect(evidenceQuery.where.document.sensitivity).toEqual(
      Not(EvidenceSensitivity.MEDICAL),
    );
    expect(evidenceQuery.relations).toEqual({ document: true });
  });

  it('assigns one active principal, optional collaborators and preserves change history', async () => {
    await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-03-10T14:00:00.000Z'),
    );

    const first = await service.updateResponsibility(
      company.id,
      userId,
      'ART9-03',
      {
        primaryEmployeeId: employees[0].id,
        collaboratorEmployeeIds: [employees[1].id],
      },
      new Date('2026-03-12T14:00:00.000Z'),
    );

    expect(
      first.assessments.find((item) => item.standard_code === 'ART9-03')
        ?.responsibility,
    ).toEqual({
      primary: {
        employee_id: employees[0].id,
        name: 'Ana Pérez',
      },
      collaborators: [
        {
          employee_id: employees[1].id,
          name: 'Luis Rojas',
        },
      ],
      updated_at: new Date('2026-03-12T14:00:00.000Z'),
    });
    expect(responsibilityHistory).toHaveLength(1);
    expect(responsibilityHistory[0].previousPrimaryEmployeeId).toBeNull();
    expect(responsibilityHistory[0].newPrimaryName).toBe('Ana Pérez');
    expect(
      assessments.find((item) => item.standardCode === 'ART9-03')?.version,
    ).toBe(2);
    expect(employeeFind).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workCenter: { companyId: company.id },
        }),
        relations: { workCenter: true },
      }),
    );

    await service.updateResponsibility(
      company.id,
      userId,
      'ART9-03',
      {
        primaryEmployeeId: employees[0].id,
        collaboratorEmployeeIds: [employees[1].id],
      },
      new Date('2026-03-13T14:00:00.000Z'),
    );

    expect(responsibilityHistory).toHaveLength(1);
  });

  it('lists only active people from the authenticated company as assignment options', async () => {
    employees.push(
      Object.assign(new Employee(), {
        id: 'df7fb722-0af2-4180-aa94-699dbb336c45',
        firstName: 'Persona',
        lastName: 'Externa',
        isActive: true,
        workCenter: { companyId: '8bfab00b-ddb5-4be4-ac14-3febcc971fe0' },
      }),
    );

    await expect(service.getResponsibilityOptions(company.id)).resolves.toEqual(
      [
        { employee_id: employees[0].id, name: 'Ana Pérez' },
        { employee_id: employees[1].id, name: 'Luis Rojas' },
      ],
    );
  });

  it('rejects inactive people and a principal repeated as collaborator', async () => {
    await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-03-10T14:00:00.000Z'),
    );

    await expect(
      service.updateResponsibility(company.id, userId, 'ART9-04', {
        primaryEmployeeId: employees[2].id,
        collaboratorEmployeeIds: [],
      }),
    ).rejects.toThrow('Los datos enviados contienen errores');

    await expect(
      service.updateResponsibility(company.id, userId, 'ART9-04', {
        primaryEmployeeId: employees[0].id,
        collaboratorEmployeeIds: [employees[0].id],
      }),
    ).rejects.toThrow('Los datos enviados contienen errores');

    employeeFind.mockClear();
    await expect(
      service.updateResponsibility(company.id, userId, 'ART9-04', {
        primaryEmployeeId: employees[0].id,
        collaboratorEmployeeIds: [employees[1].id, employees[1].id],
      }),
    ).rejects.toThrow('Los datos enviados contienen errores');
    expect(employeeFind).not.toHaveBeenCalled();
  });
});
