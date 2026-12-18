import { Company } from '@modules/organization-structure/companies/companies.entity';
import { ApplicabilityService } from '@modules/organization-structure/companies/services/applicability.service';
import { DataSource, Repository } from 'typeorm';
import { ComplianceCycleService } from './compliance-cycle.service';
import { ComplianceApplicabilityVersion } from './entities/compliance-applicability-version.entity';
import { ComplianceCycle } from './entities/compliance-cycle.entity';
import { StandardAssessmentHistory } from './entities/standard-assessment-history.entity';
import { StandardAssessment } from './entities/standard-assessment.entity';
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
  let service: ComplianceCycleService;

  beforeEach(() => {
    cycle = null;
    versions = [];
    assessments = [];
    history = [];
    company.employeeCount = 20;
    company.riskClass = 2;

    const stamp = <T extends object>(entity: T): T =>
      Object.assign(entity, {
        createdAt: new Date('2026-01-02T12:00:00.000Z'),
        updatedAt: new Date('2026-01-02T12:00:00.000Z'),
        deletedAt: null,
      });

    const cycleRepository = {
      findOne: jest.fn(async () => cycle),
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
      save: jest.fn(async (value) => {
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
      }),
    };
    const historyRepository = {
      create: jest.fn((value) =>
        Object.assign(new StandardAssessmentHistory(), value),
      ),
      save: jest.fn(async (value) => {
        history.push(value as StandardAssessmentHistory);
        return value;
      }),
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

  it('synchronizes preparation calculated by the modules and keeps its history', async () => {
    await service.synchronizeCurrent(
      company.id,
      userId,
      new Date('2026-03-10T14:00:00.000Z'),
    );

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
  });
});
