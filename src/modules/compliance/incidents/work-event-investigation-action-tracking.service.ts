import { ConflictException } from '@common/exceptions/conflict.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceFile,
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { ControlMeasureSource } from '@modules/risk-management/common/utils/enums';
import { ControlMeasure } from '@modules/risk-management/control-measures/control-measure.entity';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { AnnualPlanActivity } from '../annual-plan/entities/annual-plan-activity.entity';
import { AnnualPlan } from '../annual-plan/entities/annual-plan.entity';
import {
  AnnualPlanStatus,
  PlanActivitySource,
} from '../annual-plan/types/annual-plan.types';
import {
  LinkInvestigationActionControlDto,
  RecordInvestigationActionFollowUpDto,
  ScheduleInvestigationActionDto,
} from './dtos/investigation-action-tracking.dto';
import { InvestigationActionFollowUp } from './entities/investigation-action-follow-up.entity';
import { InvestigationAction } from './entities/investigation-action.entity';
import {
  evaluateInvestigationActionFollowUp,
  projectInvestigationActionStatus,
} from './services/investigation-action-follow-up-policy';
import {
  InvestigationActionEffectiveness,
  InvestigationActionStatus,
  InvestigationStatus,
} from './types/work-event.types';

@Injectable()
export class WorkEventInvestigationActionTrackingService {
  constructor(
    @InjectRepository(InvestigationAction)
    private readonly actionRepository: Repository<InvestigationAction>,
    @InjectRepository(RiskAssessment)
    private readonly riskRepository: Repository<RiskAssessment>,
    @InjectRepository(ControlMeasure)
    private readonly controlRepository: Repository<ControlMeasure>,
    @InjectRepository(AnnualPlan)
    private readonly planRepository: Repository<AnnualPlan>,
    @InjectRepository(AnnualPlanActivity)
    private readonly activityRepository: Repository<AnnualPlanActivity>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
  ) {}

  async recordFollowUp(
    companyId: string,
    actorId: string,
    eventId: string,
    actionId: string,
    dto: RecordInvestigationActionFollowUpDto,
  ): Promise<void> {
    const today = new Date().toISOString().slice(0, 10);
    const current = await this.requireAction(companyId, eventId, actionId);
    const evaluation = evaluateInvestigationActionFollowUp({
      currentStatus: current.status,
      nextStatus: dto.status,
      followedOn: dto.followedOn,
      lastFollowedOn: current.lastFollowedOn,
      today,
      note: dto.note,
      effectiveness: dto.effectiveness ?? null,
    });
    if (evaluation.issues.length)
      throw new ValidationException(evaluation.issues);

    await this.dataSource.transaction(async (manager) => {
      const actions = manager.getRepository(InvestigationAction);
      const action = await actions.findOne({
        where: { id: actionId, investigation: { eventId, companyId } },
        relations: { investigation: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!action) throw new NotFoundException();
      this.assertClosed(action);
      const previousStatus = action.status;
      action.status = dto.status;
      action.completedOn =
        dto.status === InvestigationActionStatus.COMPLETED
          ? previousStatus === InvestigationActionStatus.COMPLETED
            ? (action.completedOn ?? dto.followedOn)
            : dto.followedOn
          : null;
      action.effectiveness = dto.effectiveness ?? null;
      action.lastFollowedOn = dto.followedOn;
      action.updatedBy = actorId;
      await actions.save(action);
      await manager.getRepository(InvestigationActionFollowUp).save(
        manager.getRepository(InvestigationActionFollowUp).create({
          id: randomUUID(),
          actionId,
          previousStatus,
          status: dto.status,
          followedOn: dto.followedOn,
          note: dto.note.trim(),
          effectiveness: dto.effectiveness ?? null,
          createdBy: actorId,
        }),
      );
      await this.projectLinkedRecords(manager, action, actorId);
    });
  }

  async linkControlMeasure(
    companyId: string,
    actorId: string,
    eventId: string,
    actionId: string,
    dto: LinkInvestigationActionControlDto,
  ): Promise<void> {
    const current = await this.requireAction(companyId, eventId, actionId);
    if (current.controlMeasureId) {
      if (current.controlMeasureId === dto.controlMeasureId) return;
      throw new ConflictException(
        'La medida ya está vinculada con un control de la matriz.',
      );
    }
    if (
      !dto.controlMeasureId &&
      (!dto.riskAssessmentId || !dto.hierarchyLevel)
    ) {
      throw new ValidationException([
        {
          field: 'risk_assessment_id',
          message:
            'Selecciona un riesgo y la jerarquía para crear la medida de control.',
        },
      ]);
    }

    await this.dataSource.transaction(async (manager) => {
      const actions = manager.getRepository(InvestigationAction);
      const action = await actions.findOne({
        where: { id: actionId, investigation: { eventId, companyId } },
        relations: { investigation: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!action) throw new NotFoundException();
      this.assertClosed(action);
      const controls = manager.getRepository(ControlMeasure);
      let control: ControlMeasure;
      if (dto.controlMeasureId) {
        const existing = await controls.findOne({
          where: { id: dto.controlMeasureId, companyId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!existing) throw new NotFoundException();
        if (
          existing.source !== ControlMeasureSource.MANUAL &&
          existing.sourceId !== action.id
        ) {
          throw new ConflictException(
            'La medida de control ya tiene otro origen.',
          );
        }
        control = existing;
      } else {
        const risk = await manager.getRepository(RiskAssessment).findOneBy({
          id: dto.riskAssessmentId!,
          companyId,
        });
        if (!risk) throw new NotFoundException();
        control = controls.create({
          id: randomUUID(),
          companyId,
          riskAssessmentId: risk.id,
          responsibleId: null,
          responsibleEmployeeId: null,
          responsibleName: action.responsibleName,
          hierarchyLevel: dto.hierarchyLevel!,
          description: action.description,
          dueDate: action.dueOn,
          completionDate: action.completedOn,
          status: projectInvestigationActionStatus(action.status).controlStatus,
          effectivenessRating: this.effectivenessRating(action.effectiveness),
          createdBy: actorId,
          updatedBy: actorId,
          source: ControlMeasureSource.INVESTIGATION_ACTION,
          sourceId: action.id,
        });
      }
      control.source = ControlMeasureSource.INVESTIGATION_ACTION;
      control.sourceId = action.id;
      control.status = projectInvestigationActionStatus(
        action.status,
      ).controlStatus;
      control.completionDate = action.completedOn;
      control.effectivenessRating = this.effectivenessRating(
        action.effectiveness,
      );
      control.updatedBy = actorId;
      control = await controls.save(control);
      action.controlMeasureId = control.id;
      if (!action.annualPlanActivityId) {
        const linkedActivity = await manager
          .getRepository(AnnualPlanActivity)
          .findOne({
            where: {
              companyId,
              source: PlanActivitySource.CONTROL_MEASURE,
              sourceId: control.id,
            },
          });
        if (linkedActivity) {
          const plan = await manager.getRepository(AnnualPlan).findOneOrFail({
            where: { id: linkedActivity.planId },
            lock: { mode: 'pessimistic_write' },
          });
          if (plan.status === AnnualPlanStatus.ACCEPTED) {
            plan.currentVersion += 1;
            plan.status = AnnualPlanStatus.DRAFT;
          }
          plan.updatedBy = actorId;
          await manager.getRepository(AnnualPlan).save(plan);
          linkedActivity.source = PlanActivitySource.INVESTIGATION_ACTION;
          linkedActivity.sourceId = action.id;
          linkedActivity.status = projectInvestigationActionStatus(
            action.status,
          ).planStatus;
          linkedActivity.completionDate = action.completedOn;
          linkedActivity.updatedBy = actorId;
          await manager.getRepository(AnnualPlanActivity).save(linkedActivity);
          action.annualPlanActivityId = linkedActivity.id;
        }
      }
      action.updatedBy = actorId;
      await actions.save(action);
    });
  }

  async scheduleInAnnualPlan(
    companyId: string,
    actorId: string,
    eventId: string,
    actionId: string,
    dto: ScheduleInvestigationActionDto,
  ): Promise<void> {
    const current = await this.requireAction(companyId, eventId, actionId);
    if (current.annualPlanActivityId) {
      if (current.annualPlanActivityId === dto.annualPlanActivityId) return;
      throw new ConflictException(
        'La medida ya está programada en el plan anual.',
      );
    }
    const year = Number(current.dueOn.slice(0, 4));
    await this.dataSource.transaction(async (manager) => {
      const actions = manager.getRepository(InvestigationAction);
      const action = await actions.findOne({
        where: { id: actionId, investigation: { eventId, companyId } },
        relations: { investigation: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!action) throw new NotFoundException();
      this.assertClosed(action);
      const plans = manager.getRepository(AnnualPlan);
      const activities = manager.getRepository(AnnualPlanActivity);
      let activity: AnnualPlanActivity;
      let plan: AnnualPlan;
      if (dto.annualPlanActivityId) {
        const existing = await activities.findOne({
          where: { id: dto.annualPlanActivityId, companyId },
          relations: { plan: true },
          lock: { mode: 'pessimistic_write' },
        });
        if (!existing || existing.plan.year !== year)
          throw new NotFoundException();
        if (
          existing.source !== PlanActivitySource.MANUAL &&
          existing.sourceId !== action.id
        ) {
          throw new ConflictException('La actividad ya tiene otro origen.');
        }
        activity = existing;
        plan = await plans.findOneOrFail({
          where: { id: existing.planId },
          lock: { mode: 'pessimistic_write' },
        });
      } else {
        const existingPlan = await plans.findOne({
          where: { companyId, year },
          lock: { mode: 'pessimistic_write' },
        });
        if (!existingPlan) {
          throw new ValidationException([
            {
              field: 'annual_plan',
              message: `Configura primero el plan anual ${year}.`,
            },
          ]);
        }
        plan = existingPlan;
        activity = activities.create({
          id: randomUUID(),
          planId: plan.id,
          companyId,
          title: `Ejecutar medida de investigación`,
          objective: action.description,
          goal: 'Ejecutar la medida y documentar su eficacia.',
          responsibleEmployeeId: null,
          responsibleName: action.responsibleName,
          resources:
            'Recursos técnicos, humanos y financieros definidos para la medida.',
          startDate: `${year}-01-01`,
          dueDate: action.dueOn,
          createdBy: actorId,
        });
      }
      if (plan.status === AnnualPlanStatus.ACCEPTED) {
        plan.currentVersion += 1;
        plan.status = AnnualPlanStatus.DRAFT;
      }
      plan.updatedBy = actorId;
      await plans.save(plan);
      activity.source = PlanActivitySource.INVESTIGATION_ACTION;
      activity.sourceId = action.id;
      activity.status = projectInvestigationActionStatus(
        action.status,
      ).planStatus;
      activity.completionDate = action.completedOn;
      activity.updatedBy = actorId;
      activity = await activities.save(activity);
      action.annualPlanActivityId = activity.id;
      action.updatedBy = actorId;
      await actions.save(action);
    });
  }

  async uploadEvidence(
    companyId: string,
    actorId: string,
    eventId: string,
    actionId: string,
    file: EvidenceFile,
  ): Promise<void> {
    const action = await this.requireAction(companyId, eventId, actionId);
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: Number(action.dueOn.slice(0, 4)),
      classification: 'investigation_action_follow_up',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: { type: EvidenceTargetType.INVESTIGATION_ACTION, id: actionId },
      standardCodes: ['ART9-15'],
      file,
    });
  }

  async downloadEvidence(
    companyId: string,
    actorId: string,
    evidenceId: string,
  ) {
    return this.evidenceService.downloadDomainVersion(
      companyId,
      actorId,
      evidenceId,
      EvidenceTargetType.INVESTIGATION_ACTION,
    );
  }

  private async requireAction(
    companyId: string,
    eventId: string,
    actionId: string,
  ) {
    const action = await this.actionRepository.findOne({
      where: { id: actionId, investigation: { eventId, companyId } },
      relations: { investigation: true },
    });
    if (!action) throw new NotFoundException();
    this.assertClosed(action);
    return action;
  }

  private assertClosed(action: InvestigationAction): void {
    if (action.investigation.status !== InvestigationStatus.CLOSED) {
      throw new ConflictException(
        'El seguimiento comienza cuando la investigación está cerrada.',
      );
    }
  }

  private async projectLinkedRecords(
    manager: import('typeorm').EntityManager,
    action: InvestigationAction,
    actorId: string,
  ): Promise<void> {
    const projection = projectInvestigationActionStatus(action.status);
    if (action.controlMeasureId) {
      const control = await manager.getRepository(ControlMeasure).findOneBy({
        id: action.controlMeasureId,
      });
      if (control) {
        control.status = projection.controlStatus;
        control.completionDate = action.completedOn;
        control.effectivenessRating = this.effectivenessRating(
          action.effectiveness,
        );
        control.updatedBy = actorId;
        await manager.getRepository(ControlMeasure).save(control);
      }
    }
    if (action.annualPlanActivityId) {
      const activities = manager.getRepository(AnnualPlanActivity);
      const activity = await activities.findOne({
        where: { id: action.annualPlanActivityId },
        relations: { plan: true },
      });
      if (activity) {
        const plan = await manager.getRepository(AnnualPlan).findOneOrFail({
          where: { id: activity.planId },
          lock: { mode: 'pessimistic_write' },
        });
        if (plan.status === AnnualPlanStatus.ACCEPTED) {
          plan.currentVersion += 1;
          plan.status = AnnualPlanStatus.DRAFT;
        }
        plan.updatedBy = actorId;
        await manager.getRepository(AnnualPlan).save(plan);
        activity.status = projection.planStatus;
        activity.completionDate = action.completedOn;
        activity.updatedBy = actorId;
        await activities.save(activity);
      }
    }
  }

  private effectivenessRating(
    value: InvestigationActionEffectiveness | null,
  ): number | null {
    if (value === InvestigationActionEffectiveness.EFFECTIVE) return 5;
    if (value === InvestigationActionEffectiveness.PARTIALLY_EFFECTIVE)
      return 3;
    if (value === InvestigationActionEffectiveness.INEFFECTIVE) return 1;
    return null;
  }
}
