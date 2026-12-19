import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { DataSource, Repository } from 'typeorm';
import { ComplianceCycle } from '../../cycles/entities/compliance-cycle.entity';
import { StandardAssessment } from '../../cycles/entities/standard-assessment.entity';
import { StandardSelfAssessmentStatus } from '../../cycles/types/compliance-cycle.types';
import { AnnualPlanActivity } from '../entities/annual-plan-activity.entity';
import { AnnualPlan } from '../entities/annual-plan.entity';
import {
  AnnualPlanStatus,
  PlanActivitySource,
  PlanActivityStatus,
} from '../types/annual-plan.types';
import { StandardImprovementService } from './standard-improvement.service';

describe('StandardImprovementService', () => {
  const companyId = '9baef0cb-d95f-4a8b-a869-a2110f8797a9';
  const actorId = '01431dce-9d75-4034-b6c5-a7de7df18d50';
  const employeeId = '11a041c5-25d0-466d-97c5-69807212e61f';
  const assessmentId = 'fda0dd8a-a28f-4568-b3cd-899d9ff6c102';
  let plan: AnnualPlan;
  let assessment: StandardAssessment;
  let activities: AnnualPlanActivity[];
  let service: StandardImprovementService;
  let findAssessment: jest.Mock;
  let findEmployee: jest.Mock;
  let saveActivity: jest.Mock;
  let savePlan: jest.Mock;

  beforeEach(() => {
    plan = Object.assign(new AnnualPlan(), {
      id: '13e21a62-ef5c-41a6-bd71-8ac75e2fd79a',
      companyId,
      year: 2026,
      status: AnnualPlanStatus.ACCEPTED,
      currentVersion: 1,
      updatedBy: actorId,
    });
    const cycle = Object.assign(new ComplianceCycle(), {
      id: '00d6838e-cc6d-4ae7-b24f-24112dbed420',
      companyId,
      year: 2026,
    });
    assessment = Object.assign(new StandardAssessment(), {
      id: assessmentId,
      cycleId: cycle.id,
      companyId,
      standardCode: 'ART9-07',
      selfAssessmentStatus: StandardSelfAssessmentStatus.NON_COMPLIANT,
      observation: 'La política aún no tiene aprobación firmada.',
      reviewedAt: new Date('2026-12-19T15:00:00.000Z'),
      version: 3,
    });
    const employee = Object.assign(new Employee(), {
      id: employeeId,
      firstName: 'Ana',
      lastName: 'Pérez',
      isActive: true,
      workCenter: { companyId },
    });
    activities = [];

    savePlan = jest.fn(async (value) => value);
    const planRepository = {
      findOne: jest.fn(async () => plan),
      findOneOrFail: jest.fn(async () => plan),
      save: savePlan,
    };
    const cycleRepository = { findOne: jest.fn(async () => cycle) };
    findAssessment = jest.fn(async () => assessment);
    const assessmentRepository = {
      findOne: findAssessment,
    };
    findEmployee = jest.fn(async () => employee);
    const employeeRepository = { findOne: findEmployee };
    saveActivity = jest.fn(async (value) => {
      if (!activities.some((item) => item.id === value.id))
        activities.push(value);
      return value;
    });
    const activityRepository = {
      findOne: jest.fn(
        async () =>
          activities.find(
            (item) =>
              item.source === PlanActivitySource.STANDARD_ASSESSMENT &&
              item.sourceId === assessmentId,
          ) ?? null,
      ),
      create: jest.fn((value) =>
        Object.assign(new AnnualPlanActivity(), value),
      ),
      save: saveActivity,
    };
    const manager = {
      getRepository: jest.fn((entity) => {
        if (entity === AnnualPlan) return planRepository;
        if (entity === AnnualPlanActivity) return activityRepository;
        if (entity === StandardAssessment) return assessmentRepository;
        throw new Error('Unexpected repository');
      }),
    };
    const dataSource = {
      transaction: jest.fn(async (callback) => callback(manager)),
    };

    service = new StandardImprovementService(
      planRepository as unknown as Repository<AnnualPlan>,
      activityRepository as unknown as Repository<AnnualPlanActivity>,
      cycleRepository as unknown as Repository<ComplianceCycle>,
      assessmentRepository as unknown as Repository<StandardAssessment>,
      employeeRepository as unknown as Repository<Employee>,
      dataSource as unknown as DataSource,
    );
  });

  it('creates one linked activity with an immutable finding snapshot', async () => {
    const result = await service.upsert(
      companyId,
      actorId,
      2026,
      'ART9-07',
      payload(),
    );

    expect(result).toEqual(
      expect.objectContaining({
        source: PlanActivitySource.STANDARD_ASSESSMENT,
        sourceId: assessmentId,
        title: 'Aprobar y divulgar la política de SST',
        responsibleName: 'Ana Pérez',
        status: PlanActivityStatus.PLANNED,
        sourceSnapshot: {
          standardCode: 'ART9-07',
          assessmentVersion: 3,
          finding: 'La política aún no tiene aprobación firmada.',
          reviewedAt: '2026-12-19T15:00:00.000Z',
        },
      }),
    );
    expect(plan.status).toBe(AnnualPlanStatus.DRAFT);
    expect(plan.currentVersion).toBe(2);
    expect(findEmployee).toHaveBeenCalledWith({
      where: { id: employeeId, isActive: true },
      relations: { workCenter: true },
    });
  });

  it('updates the same linked activity idempotently without reopening a new revision', async () => {
    const first = await service.upsert(
      companyId,
      actorId,
      2026,
      'ART9-07',
      payload(),
    );
    const second = await service.upsert(
      companyId,
      actorId,
      2026,
      'ART9-07',
      payload(),
    );

    expect(second.id).toBe(first.id);
    expect(activities).toHaveLength(1);
    expect(plan.currentVersion).toBe(2);
    expect(savePlan).toHaveBeenCalledTimes(1);
    expect(saveActivity).toHaveBeenCalledTimes(1);
  });

  it('keeps the original finding snapshot when the activity is edited later', async () => {
    const first = await service.upsert(
      companyId,
      actorId,
      2026,
      'ART9-07',
      payload(),
    );
    assessment.observation = 'El hallazgo fue reformulado después.';
    assessment.version = 4;

    const second = await service.upsert(companyId, actorId, 2026, 'ART9-07', {
      ...payload(),
      title: 'Aprobar, firmar y divulgar la política',
    });

    expect(second.id).toBe(first.id);
    expect(second.title).toBe('Aprobar, firmar y divulgar la política');
    expect(second.sourceSnapshot).toEqual({
      standardCode: 'ART9-07',
      assessmentVersion: 3,
      finding: 'La política aún no tiene aprobación firmada.',
      reviewedAt: '2026-12-19T15:00:00.000Z',
    });
  });

  it('rejects planning when the current decision is no longer non-compliant', async () => {
    assessment.selfAssessmentStatus = StandardSelfAssessmentStatus.COMPLIANT;

    await expect(
      service.upsert(companyId, actorId, 2026, 'ART9-07', payload()),
    ).rejects.toBeInstanceOf(ValidationException);
    expect(activities).toHaveLength(0);
  });

  it('rejects a code outside the Article 9 catalog', async () => {
    await expect(
      service.upsert(companyId, actorId, 2026, 'ART3-01', payload()),
    ).rejects.toBeInstanceOf(ValidationException);
    expect(findEmployee).not.toHaveBeenCalled();
  });

  it('rejects a responsible person from another company', async () => {
    findEmployee.mockResolvedValue(
      Object.assign(new Employee(), {
        id: employeeId,
        firstName: 'Ana',
        lastName: 'Pérez',
        isActive: true,
        workCenter: { companyId: 'd9a56bfa-234d-4c58-94cf-c5fd76ec54c1' },
      }),
    );

    await expect(
      service.upsert(companyId, actorId, 2026, 'ART9-07', payload()),
    ).rejects.toBeInstanceOf(ValidationException);
    expect(findAssessment).not.toHaveBeenCalled();
  });

  it.each([
    ['missing', null],
    [
      'without a finding',
      Object.assign(new StandardAssessment(), {
        id: assessmentId,
        selfAssessmentStatus: StandardSelfAssessmentStatus.NON_COMPLIANT,
        observation: undefined,
        reviewedAt: new Date('2026-12-19T15:00:00.000Z'),
      }),
    ],
  ])('rejects an assessment %s', async (_case, currentAssessment) => {
    findAssessment.mockResolvedValue(currentAssessment);

    await expect(
      service.upsert(companyId, actorId, 2026, 'ART9-07', payload()),
    ).rejects.toBeInstanceOf(ValidationException);
    expect(saveActivity).not.toHaveBeenCalled();
  });

  function payload() {
    return {
      title: '  Aprobar y divulgar la política de SST  ',
      goal: 'Política firmada y comunicada a todas las sedes.',
      responsibleEmployeeId: employeeId,
      resources: 'Tiempo de gerencia y canales internos.',
      startDate: '2026-12-19',
      dueDate: '2026-12-30',
    };
  }
});
