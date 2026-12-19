import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { ARTICLE_NINE_STANDARDS } from '../../standards/article-nine-standards.catalog';
import { ComplianceCycle } from '../../cycles/entities/compliance-cycle.entity';
import { StandardAssessment } from '../../cycles/entities/standard-assessment.entity';
import { StandardSelfAssessmentStatus } from '../../cycles/types/compliance-cycle.types';
import { UpsertStandardImprovementDto } from '../dtos/annual-plan.dto';
import { AnnualPlanActivity } from '../entities/annual-plan-activity.entity';
import { AnnualPlan } from '../entities/annual-plan.entity';
import {
  PlanActivitySource,
  PlanActivityStatus,
} from '../types/annual-plan.types';
import {
  openAnnualPlanRevision,
  validateAnnualPlanActivityDates,
} from './annual-plan-activity-policy';

interface ImprovementValues {
  title: string;
  goal: string;
  responsibleEmployeeId: string;
  responsibleName: string;
  resources: string;
  startDate: string;
  dueDate: string;
}

@Injectable()
export class StandardImprovementService {
  constructor(
    @InjectRepository(AnnualPlan)
    private readonly planRepository: Repository<AnnualPlan>,
    @InjectRepository(AnnualPlanActivity)
    private readonly activityRepository: Repository<AnnualPlanActivity>,
    @InjectRepository(ComplianceCycle)
    private readonly cycleRepository: Repository<ComplianceCycle>,
    @InjectRepository(StandardAssessment)
    private readonly assessmentRepository: Repository<StandardAssessment>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly dataSource: DataSource,
  ) {}

  async upsert(
    companyId: string,
    actorId: string,
    year: number,
    standardCode: string,
    dto: UpsertStandardImprovementDto,
  ): Promise<AnnualPlanActivity> {
    this.validateStandard(standardCode);
    validateAnnualPlanActivityDates(
      year,
      dto.startDate,
      dto.dueDate,
      'Las fechas deben estar ordenadas y pertenecer a la vigencia.',
    );
    const [plan, cycle, employee] = await Promise.all([
      this.planRepository.findOne({ where: { companyId, year } }),
      this.cycleRepository.findOne({ where: { companyId, year } }),
      this.employeeRepository.findOne({
        where: { id: dto.responsibleEmployeeId, isActive: true },
        relations: { workCenter: true },
      }),
    ]);
    if (!plan) {
      throw new ValidationException([
        {
          field: 'plan',
          message: 'Configura primero el Plan Anual de esta vigencia.',
        },
      ]);
    }
    if (!cycle) throw new NotFoundException();
    if (!employee || employee.workCenter.companyId !== companyId) {
      throw new ValidationException([
        {
          field: 'responsible_employee_id',
          message: 'Selecciona una persona activa de esta empresa.',
        },
      ]);
    }
    const assessment = await this.assessmentRepository.findOne({
      where: { cycleId: cycle.id, companyId, standardCode },
    });
    this.requireNonCompliant(assessment);
    const values = this.values(dto, employee);

    return this.dataSource.transaction(async (manager) => {
      const plans = manager.getRepository(AnnualPlan);
      const assessments = manager.getRepository(StandardAssessment);
      const activities = manager.getRepository(AnnualPlanActivity);
      const lockedPlan = await plans.findOneOrFail({
        where: { id: plan.id, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      const lockedAssessment = await assessments.findOne({
        where: { id: assessment.id, companyId },
        lock: { mode: 'pessimistic_read' },
      });
      this.requireNonCompliant(lockedAssessment);
      const existing = await activities.findOne({
        where: {
          planId: lockedPlan.id,
          companyId,
          source: PlanActivitySource.STANDARD_ASSESSMENT,
          sourceId: lockedAssessment.id,
        },
      });
      if (existing && !this.activityChanged(existing, values)) return existing;

      openAnnualPlanRevision(lockedPlan, actorId);
      await plans.save(lockedPlan);
      let activity = existing;
      if (!activity) {
        activity = activities.create({
          id: randomUUID(),
          planId: lockedPlan.id,
          companyId,
          source: PlanActivitySource.STANDARD_ASSESSMENT,
          sourceId: lockedAssessment.id,
          sourceSnapshot: {
            standardCode,
            assessmentVersion: lockedAssessment.version,
            finding: lockedAssessment.observation,
            reviewedAt: lockedAssessment.reviewedAt.toISOString(),
          },
          objective: `Atender el hallazgo registrado para ${standardCode}.`,
          status: PlanActivityStatus.PLANNED,
          completionDate: null,
          createdBy: actorId,
        });
      }
      Object.assign(activity, values, { updatedBy: actorId });
      return activities.save(activity);
    });
  }

  private validateStandard(standardCode: string): void {
    if (
      ARTICLE_NINE_STANDARDS.some((standard) => standard.code === standardCode)
    )
      return;
    throw new ValidationException([
      {
        field: 'standard_code',
        message: 'El estándar no pertenece al Artículo 9.',
      },
    ]);
  }

  private requireNonCompliant(
    assessment: StandardAssessment | null,
  ): asserts assessment is StandardAssessment & {
    observation: string;
    reviewedAt: Date;
  } {
    if (
      assessment?.selfAssessmentStatus ===
        StandardSelfAssessmentStatus.NON_COMPLIANT &&
      assessment.observation?.trim() &&
      assessment.reviewedAt
    ) {
      return;
    }
    throw new ValidationException([
      {
        field: 'assessment',
        message:
          'Guarda primero una decisión “No cumple” con la explicación del hallazgo.',
      },
    ]);
  }

  private values(
    dto: UpsertStandardImprovementDto,
    employee: Employee,
  ): ImprovementValues {
    return {
      title: dto.title.trim(),
      goal: dto.goal.trim(),
      responsibleEmployeeId: employee.id,
      responsibleName: `${employee.firstName} ${employee.lastName}`.trim(),
      resources: dto.resources.trim(),
      startDate: dto.startDate,
      dueDate: dto.dueDate,
    };
  }

  private activityChanged(
    activity: AnnualPlanActivity,
    values: ImprovementValues,
  ): boolean {
    return Object.entries(values).some(
      ([key, value]) => activity[key as keyof ImprovementValues] !== value,
    );
  }
}
