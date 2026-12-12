import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { AnnualPlanActivity } from '@modules/compliance/annual-plan/entities/annual-plan-activity.entity';
import { SstTraining } from '@modules/compliance/trainings/entities/sst-training.entity';
import { TrainingStatus } from '@modules/compliance/trainings/types/training.types';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceFile,
  EvidenceSensitivity,
  EvidenceTargetType,
  EvidenceVersionView,
} from '@modules/evidence/types/evidence.types';
import { InterventionLevel } from '@modules/risk-management/common/utils/enums';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { dateInColombia } from '../cycles/services/compliance-cycle-policy';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { HealthDiagnosis } from '../health-diagnosis/entities/health-diagnosis.entity';
import { HealthDiagnosisStatus } from '../health-diagnosis/health-diagnosis.types';
import { UpsertOccupationalMedicineActivityDto } from './occupational-medicine.dto';
import { OccupationalMedicineActivity } from './entities/occupational-medicine-activity.entity';
import {
  OccupationalMedicineActivityStatus,
  OccupationalMedicineSourceType,
} from './occupational-medicine.types';
import {
  evaluateOccupationalMedicineWorkflow,
  validateOccupationalMedicineActivity,
} from './services/occupational-medicine-policy';

export type UploadedOccupationalMedicineFile = EvidenceFile;

@Injectable()
export class OccupationalMedicineService {
  constructor(
    @InjectRepository(OccupationalMedicineActivity)
    private readonly activityRepository: Repository<OccupationalMedicineActivity>,
    @InjectRepository(HealthDiagnosis)
    private readonly diagnosisRepository: Repository<HealthDiagnosis>,
    @InjectRepository(RiskAssessment)
    private readonly riskRepository: Repository<RiskAssessment>,
    @InjectRepository(AnnualPlanActivity)
    private readonly planActivityRepository: Repository<AnnualPlanActivity>,
    @InjectRepository(SstTraining)
    private readonly trainingRepository: Repository<SstTraining>,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async overview(companyId: string, year: number) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const [activities, diagnosis, risks, planActivities, trainings] =
      await Promise.all([
        this.activityRepository.find({
          where: { companyId, year },
          relations: { annualPlanActivity: true, training: true },
          order: { plannedOn: 'ASC', createdAt: 'ASC' },
        }),
        this.latestClosedDiagnosis(companyId, year),
        this.riskRepository.find({
          where: {
            companyId,
            interventionLevel: In([InterventionLevel.I, InterventionLevel.II]),
          },
          relations: { hazard: true },
          order: { nr: 'DESC' },
        }),
        this.planActivityRepository.find({
          where: { companyId, plan: { year } },
          order: { title: 'ASC' },
        }),
        this.trainingRepository.find({
          where: {
            companyId,
            scheduledAt: Between(
              new Date(`${year}-01-01T00:00:00.000Z`),
              new Date(`${year}-12-31T23:59:59.999Z`),
            ),
          },
          order: { scheduledAt: 'ASC' },
        }),
      ]);
    const [ownEvidence, planEvidence] = await Promise.all([
      this.evidenceService.listDomainEvidence(
        companyId,
        EvidenceTargetType.OCCUPATIONAL_MEDICINE_ACTIVITY,
        activities.map((activity) => activity.id),
      ),
      this.evidenceService.listDomainEvidence(
        companyId,
        EvidenceTargetType.ANNUAL_PLAN_ACTIVITY,
        activities
          .map((activity) => activity.annualPlanActivityId)
          .filter((id): id is string => Boolean(id)),
      ),
    ]);
    const ownByActivity = this.currentEvidenceByTarget(ownEvidence);
    const planEvidenceIds = new Set(
      planEvidence
        .filter((item) => item.isCurrent)
        .map((item) => item.targetId),
    );
    const priorities = diagnosis?.priorities ?? [];
    const today = dateInColombia(new Date()).slice(0, 10);
    const workflow = evaluateOccupationalMedicineWorkflow({
      sourceCount: priorities.length + risks.length,
      activities,
      today,
    });

    return {
      year,
      workflow: {
        next_action: workflow.nextAction,
        activity_count: workflow.total,
        planned_count: workflow.planned,
        completed_count: workflow.completed,
        overdue_count: workflow.overdue,
        completion_percentage: workflow.completionPercentage,
      },
      sources: {
        diagnosis_revision: diagnosis?.revision ?? null,
        diagnosis_priorities: priorities.map((priority) => ({
          id: priority.id,
          title: priority.title,
          recommendation: priority.recommendation,
        })),
        priority_risks: risks.map((risk) => ({
          id: risk.id,
          title: risk.hazard.name,
          process: risk.processName,
          activity: risk.activity,
          intervention_level: risk.interventionLevel,
          risk_level: risk.nr,
        })),
      },
      activities: activities.map((activity) => {
        const evidence = ownByActivity.get(activity.id) ?? null;
        const linkedEvidence = Boolean(
          (activity.training &&
            activity.training.status === TrainingStatus.COMPLETED) ||
          (activity.annualPlanActivityId &&
            planEvidenceIds.has(activity.annualPlanActivityId)),
        );
        return {
          id: activity.id,
          activity_type: activity.activityType,
          source_type: activity.sourceType,
          source_id: activity.sourceId,
          source_label: activity.sourceLabelSnapshot,
          title: activity.title,
          population: activity.population,
          responsible_name: activity.responsibleName,
          planned_on: activity.plannedOn,
          status: activity.status,
          executed_on: activity.executedOn,
          result: activity.result,
          annual_plan_activity_id: activity.annualPlanActivityId,
          annual_plan_activity_title:
            activity.annualPlanActivity?.title ?? null,
          training_id: activity.trainingId,
          training_title: activity.training?.title ?? null,
          has_linked_evidence: linkedEvidence,
          evidence: evidence ? this.evidenceView(evidence) : null,
          is_overdue:
            activity.status === OccupationalMedicineActivityStatus.PLANNED &&
            activity.plannedOn < today,
        };
      }),
      options: {
        annual_plan_activities: planActivities.map((activity) => ({
          id: activity.id,
          title: activity.title,
          status: activity.status,
        })),
        trainings: trainings.map((training) => ({
          id: training.id,
          title: training.title,
          scheduled_at: training.scheduledAt,
          status: training.status,
        })),
      },
      standard_context: {
        applicable_article: 9,
        standard_codes: ['ART9-11'],
      },
      validation_scope:
        'La trazabilidad demuestra definición y ejecución; no declara cumplimiento automáticamente.',
    };
  }

  async upsert(
    companyId: string,
    actorId: string,
    year: number,
    activityId: string,
    dto: UpsertOccupationalMedicineActivityDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const existing = await this.activityRepository.findOne({
      where: { id: activityId, companyId, year },
    });
    const [sourceLabel, planActivity, training, ownEvidence] =
      await Promise.all([
        this.requireSource(companyId, year, dto.sourceType, dto.sourceId),
        this.requirePlanActivity(companyId, year, dto.annualPlanActivityId),
        this.requireTraining(companyId, year, dto.trainingId),
        this.evidenceService.listDomainEvidence(
          companyId,
          EvidenceTargetType.OCCUPATIONAL_MEDICINE_ACTIVITY,
          [activityId],
        ),
      ]);
    const hasPlanEvidence = planActivity
      ? await this.evidenceService.hasCurrentDomainEvidence(
          companyId,
          EvidenceTargetType.ANNUAL_PLAN_ACTIVITY,
          planActivity.id,
        )
      : false;
    const errors = validateOccupationalMedicineActivity({
      year,
      sourceType: dto.sourceType,
      sourceId: dto.sourceId,
      plannedOn: dto.plannedOn,
      status: dto.status,
      executedOn: dto.executedOn ?? null,
      result: dto.result ?? null,
      hasOwnEvidence: ownEvidence.some((item) => item.isCurrent),
      hasLinkedEvidence:
        hasPlanEvidence || training?.status === TrainingStatus.COMPLETED,
    });
    if (errors.length) throw new ValidationException(errors);
    const activity =
      existing ??
      this.activityRepository.create({
        id: activityId,
        companyId,
        year,
        createdBy: actorId,
      });
    Object.assign(activity, {
      activityType: dto.activityType,
      sourceType: dto.sourceType,
      sourceId: dto.sourceId,
      sourceLabelSnapshot: sourceLabel,
      title: dto.title.trim(),
      population: dto.population.trim(),
      responsibleName: dto.responsibleName.trim(),
      plannedOn: dto.plannedOn,
      status: dto.status,
      executedOn: dto.executedOn ?? null,
      result: dto.result?.trim() || null,
      annualPlanActivityId: planActivity?.id ?? null,
      trainingId: training?.id ?? null,
      updatedBy: actorId,
    });
    await this.activityRepository.save(activity);
    return this.overview(companyId, year);
  }

  async uploadEvidence(
    companyId: string,
    actorId: string,
    year: number,
    activityId: string,
    file: UploadedOccupationalMedicineFile,
  ) {
    const activity = await this.activityRepository.findOne({
      where: { id: activityId, companyId, year },
    });
    if (!activity) throw new NotFoundException();
    const saved = await this.evidenceService.saveDomainEvidence({
      documentId: activity.evidenceDocumentId ?? undefined,
      companyId,
      actorId,
      validityYear: year,
      classification: 'occupational_medicine_execution',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: {
        type: EvidenceTargetType.OCCUPATIONAL_MEDICINE_ACTIVITY,
        id: activity.id,
      },
      standardCodes: ['ART9-11'],
      file,
    });
    activity.evidenceDocumentId = saved.documentId;
    activity.updatedBy = actorId;
    await this.activityRepository.save(activity);
    return this.overview(companyId, year);
  }

  downloadEvidence(companyId: string, actorId: string, evidenceId: string) {
    return this.evidenceService.downloadDomainVersion(
      companyId,
      actorId,
      evidenceId,
      EvidenceTargetType.OCCUPATIONAL_MEDICINE_ACTIVITY,
    );
  }

  private async requireSource(
    companyId: string,
    year: number,
    sourceType: OccupationalMedicineSourceType,
    sourceId: string,
  ): Promise<string> {
    if (sourceType === OccupationalMedicineSourceType.HEALTH_DIAGNOSIS) {
      const diagnosis = await this.latestClosedDiagnosis(companyId, year);
      const priority = diagnosis?.priorities.find(
        (item) => item.id === sourceId,
      );
      if (!priority) throw new NotFoundException();
      return priority.title;
    }
    const risk = await this.riskRepository.findOne({
      where: {
        id: sourceId,
        companyId,
        interventionLevel: In([InterventionLevel.I, InterventionLevel.II]),
      },
      relations: { hazard: true },
    });
    if (!risk) throw new NotFoundException();
    return `${risk.hazard.name} · ${risk.processName}`;
  }

  private latestClosedDiagnosis(companyId: string, year: number) {
    return this.diagnosisRepository.findOne({
      where: { companyId, year, status: HealthDiagnosisStatus.CLOSED },
      order: { revision: 'DESC' },
    });
  }

  private async requirePlanActivity(
    companyId: string,
    year: number,
    id?: string | null,
  ) {
    if (!id) return null;
    const activity = await this.planActivityRepository.findOne({
      where: { id, companyId, plan: { year } },
    });
    if (!activity) throw new NotFoundException();
    return activity;
  }

  private async requireTraining(
    companyId: string,
    year: number,
    id?: string | null,
  ) {
    if (!id) return null;
    const training = await this.trainingRepository.findOne({
      where: { id, companyId },
    });
    if (!training || training.scheduledAt.getUTCFullYear() !== year) {
      throw new NotFoundException();
    }
    return training;
  }

  private currentEvidenceByTarget(items: EvidenceVersionView[]) {
    return new Map(
      items
        .filter((item) => item.isCurrent)
        .map((item) => [item.targetId, item]),
    );
  }

  private evidenceView(evidence: EvidenceVersionView) {
    return {
      id: evidence.id,
      document_id: evidence.documentId,
      name: evidence.originalName,
      hash: evidence.contentHash,
      uploaded_at: evidence.uploadedAt,
    };
  }

  private async requireArticleNine(companyId: string, year: number) {
    const article = await this.standardContext.resolveApplicableArticle(
      companyId,
      `${year}-12-31`,
    );
    if (article !== 9) throw new NotFoundException();
  }

  private validateYear(year: number): void {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new ValidationException([
        { field: 'year', message: 'Selecciona una vigencia válida.' },
      ]);
    }
  }
}
