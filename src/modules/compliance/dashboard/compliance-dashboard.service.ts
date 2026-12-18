import { ControlMeasure } from '@modules/risk-management/control-measures/control-measure.entity';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AnnualPlanService } from '../annual-plan/annual-plan.service';
import { ComplianceCycleService } from '../cycles/compliance-cycle.service';
import { CopasstService } from '../copasst/copasst.service';
import { DocumentaryArchiveService } from '../documentary-archive/documentary-archive.service';
import { EmergencyBrigadeService } from '../emergency-brigade/emergency-brigade.service';
import { EmergencyPlanService } from '../emergency-plan/emergency-plan.service';
import { HealthDiagnosisService } from '../health-diagnosis/health-diagnosis.service';
import { WorkEventsService } from '../incidents/work-events.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { ManagementReviewService } from '../management-review/management-review.service';
import { MedicalEvaluationService } from '../medical-evaluations/medical-evaluation.service';
import { MedicalEvaluationAccessLevel } from '../medical-evaluations/services/medical-evaluation-access';
import { MedicalRestrictionService } from '../medical-restrictions/medical-restriction.service';
import { MedicalRestrictionAccessLevel } from '../medical-restrictions/services/medical-restriction-policy';
import { OccupationalMedicineService } from '../occupational-medicine/occupational-medicine.service';
import { PpeService } from '../ppe/ppe.service';
import { ResourceAllocationService } from '../resource-allocation/resource-allocation.service';
import { ResponsibleSstService } from '../responsible-sst/responsible-sst.service';
import { SocialSecurityPayrollService } from '../social-security/social-security-payroll.service';
import { SstPolicyService } from '../sst-policy/sst-policy.service';
import { TrainingService } from '../trainings/training.service';
import { CoexistenceService } from '../workplace-coexistence/coexistence.service';
import {
  committeePreparation,
  investigationPreparation,
  medicalEvaluationPreparation,
  medicalRestrictionPreparation,
  payrollPreparation,
  preparationFromValue,
  reportPreparation,
  responsiblePreparation,
  riskPreparation,
  statusFromFacts,
  workflowPreparation,
  type Preparation,
} from './services/dashboard-preparation-policy';

@Injectable()
export class ComplianceDashboardService {
  constructor(
    private readonly cycles: ComplianceCycleService,
    private readonly responsible: ResponsibleSstService,
    private readonly resources: ResourceAllocationService,
    private readonly payroll: SocialSecurityPayrollService,
    private readonly copasst: CopasstService,
    private readonly coexistence: CoexistenceService,
    private readonly training: TrainingService,
    private readonly policy: SstPolicyService,
    private readonly annualPlan: AnnualPlanService,
    private readonly archive: DocumentaryArchiveService,
    private readonly diagnosis: HealthDiagnosisService,
    private readonly medicine: OccupationalMedicineService,
    private readonly medicalEvaluations: MedicalEvaluationService,
    private readonly medicalRestrictions: MedicalRestrictionService,
    private readonly events: WorkEventsService,
    private readonly maintenance: MaintenanceService,
    private readonly ppe: PpeService,
    private readonly emergencyPlan: EmergencyPlanService,
    private readonly brigade: EmergencyBrigadeService,
    private readonly managementReview: ManagementReviewService,
    @InjectRepository(RiskAssessment)
    private readonly risks: Repository<RiskAssessment>,
    @InjectRepository(ControlMeasure)
    private readonly controls: Repository<ControlMeasure>,
  ) {}

  async current(companyId: string, userId: string) {
    const cycle = await this.cycles.synchronizeCurrent(companyId, userId);
    if (cycle.current_applicability.applicable_article !== 9) return cycle;

    const year = cycle.year;
    const [
      responsible,
      resources,
      payroll,
      copasst,
      coexistence,
      training,
      policy,
      annualPlan,
      archive,
      diagnosis,
      medicine,
      medicalEvaluations,
      medicalRestrictions,
      events,
      maintenance,
      ppe,
      emergencyPlan,
      brigade,
      managementReview,
      riskCount,
      controlCount,
    ] = await Promise.all([
      this.responsible.getOverview(companyId, userId),
      this.resources.overview(companyId, userId, year),
      this.payroll.getOverview(companyId, year),
      this.copasst.overview(companyId),
      this.coexistence.overview(companyId),
      this.training.getOverview(companyId),
      this.policy.overview(companyId, userId, year),
      this.annualPlan.getOverview(companyId, userId, year),
      this.archive.overview(companyId, year),
      this.diagnosis.overview(companyId, year),
      this.medicine.overview(companyId, year),
      this.medicalEvaluations.getOverview(
        companyId,
        MedicalEvaluationAccessLevel.AGGREGATE,
      ),
      this.medicalRestrictions.getOverview(
        companyId,
        userId,
        MedicalRestrictionAccessLevel.AGGREGATE,
      ),
      this.events.getOverview(companyId),
      this.maintenance.overview(companyId, year),
      this.ppe.overview(companyId, year),
      this.emergencyPlan.overview(companyId, userId, year),
      this.brigade.overview(companyId, userId, year),
      this.managementReview.overview(companyId, userId, year),
      this.risks.count({ where: { companyId } }),
      this.controls.count({ where: { companyId } }),
    ]);

    const statuses = new Map<string, Preparation>([
      [
        'ART9-01',
        responsiblePreparation({
          hasProfile: Boolean(responsible.profile),
          completionPercentage: responsible.evaluation.completion_percentage,
          status: responsible.evaluation.status,
        }),
      ],
      ['ART9-02', preparationFromValue(resources.summary.preparation)],
      [
        'ART9-03',
        payrollPreparation(payroll.periods.map(({ status }) => status)),
      ],
      ['ART9-04', committeePreparation(copasst.periods)],
      ['ART9-05', committeePreparation(coexistence.periods)],
      [
        'ART9-06',
        workflowPreparation(
          training.trainings.length,
          training.program_readiness.status,
          'ready_for_review',
        ),
      ],
      ['ART9-07', preparationFromValue(policy.workflow.preparation)],
      [
        'ART9-08',
        statusFromFacts(
          Boolean(annualPlan.plan),
          annualPlan.acceptance.status === 'accepted',
        ),
      ],
      ['ART9-09', preparationFromValue(archive.workflow.preparation)],
      [
        'ART9-10',
        statusFromFacts(
          Boolean(diagnosis.diagnosis),
          String(diagnosis.diagnosis?.status) === 'closed',
        ),
      ],
      [
        'ART9-11',
        workflowPreparation(
          medicine.workflow.activity_count,
          medicine.workflow.next_action,
          'documented',
        ),
      ],
      [
        'ART9-12',
        medicalEvaluationPreparation({
          activeWorkerCount: medicalEvaluations.summary.active_worker_count,
          evaluatedWorkerCount:
            medicalEvaluations.summary.evaluated_worker_count,
          overdueCount: medicalEvaluations.summary.overdue_count,
        }),
      ],
      [
        'ART9-13',
        medicalRestrictionPreparation(
          medicalRestrictions.summary,
          medicalEvaluations.summary.evaluated_worker_count,
        ),
      ],
      [
        'ART9-14',
        reportPreparation({
          hasLegalCalendar: Boolean(events.legal_calendar),
          scheduleCount: events.schedules.length,
          events: events.events.map((event) => ({
            reportDueOn: event.report_due_on,
            reportCount: event.reports.length,
          })),
        }),
      ],
      [
        'ART9-15',
        investigationPreparation({
          hasLegalCalendar: Boolean(events.legal_calendar),
          investigationStatuses: events.events.map((event) =>
            event.investigation ? String(event.investigation.status) : null,
          ),
        }),
      ],
      ['ART9-16', riskPreparation(riskCount, controlCount)],
      [
        'ART9-17',
        workflowPreparation(
          maintenance.workflow.asset_count,
          maintenance.workflow.next_action,
          'current',
        ),
      ],
      [
        'ART9-18',
        workflowPreparation(
          ppe.workflow.item_count,
          ppe.workflow.next_action,
          'current',
        ),
      ],
      [
        'ART9-19',
        workflowPreparation(
          emergencyPlan.workflow.version_count,
          emergencyPlan.workflow.next_action,
          'current',
        ),
      ],
      [
        'ART9-20',
        statusFromFacts(
          Boolean(brigade.workflow.version_count),
          brigade.workflow.is_ready_to_review,
        ),
      ],
      [
        'ART9-21',
        statusFromFacts(
          Boolean(managementReview.review),
          String(managementReview.workflow.preparation) === 'completed',
        ),
      ],
    ]);

    return this.cycles.synchronizePreparation(
      companyId,
      userId,
      year,
      statuses,
    );
  }
}
