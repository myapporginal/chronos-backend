import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompaniesModule } from '@modules/organization-structure/companies/companies.module';
import { SstResponsible } from './responsible-sst/entities/sst-responsible.entity';
import { ResponsibleSstController } from './responsible-sst/responsible-sst.controller';
import { ResponsibleSstService } from './responsible-sst/responsible-sst.service';
import { ResponsibleProfileEvaluatorService } from './responsible-sst/services/responsible-profile-evaluator.service';
import { User } from '@modules/access-control/users/user.entity';
import { DesignationAcceptance } from './legal-representative/entities/designation-acceptance.entity';
import { LegalRepresentativeActivation } from './legal-representative/entities/legal-representative-activation.entity';
import { LegalRepresentative } from './legal-representative/entities/legal-representative.entity';
import {
  LegalRepresentativeActivationController,
  LegalRepresentativeController,
} from './legal-representative/legal-representative.controller';
import { LegalRepresentativeService } from './legal-representative/legal-representative.service';
import { DesignationService } from './legal-representative/designation.service';
import { ActivationTokenService } from './legal-representative/services/activation-token.service';
import { DesignationSnapshotService } from './legal-representative/services/designation-snapshot.service';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Position } from '@modules/organization-structure/positions/position.entity';
import { SocialSecurityPayrollController } from './social-security/social-security-payroll.controller';
import { SocialSecurityPayrollService } from './social-security/social-security-payroll.service';
import { HighRiskPensionPeriod } from './social-security/entities/high-risk-pension-period.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import { SstTraining } from './trainings/entities/sst-training.entity';
import { TrainingAttendanceLink } from './trainings/entities/training-attendance-link.entity';
import { TrainingParticipant } from './trainings/entities/training-participant.entity';
import {
  PublicTrainingAttendanceController,
  TrainingController,
} from './trainings/training.controller';
import { TrainingService } from './trainings/training.service';
import { TrainingAttendanceTokenService } from './trainings/services/training-attendance-token.service';
import { AnnualPlan } from './annual-plan/entities/annual-plan.entity';
import { AnnualPlanActivity } from './annual-plan/entities/annual-plan-activity.entity';
import { AnnualPlanAcceptance } from './annual-plan/entities/annual-plan-acceptance.entity';
import { AnnualPlanController } from './annual-plan/annual-plan.controller';
import { AnnualPlanService } from './annual-plan/annual-plan.service';
import { AnnualPlanSnapshotService } from './annual-plan/services/annual-plan-snapshot.service';
import { StandardImprovementService } from './annual-plan/services/standard-improvement.service';
import { ComplianceCycle } from './cycles/entities/compliance-cycle.entity';
import { StandardAssessment } from './cycles/entities/standard-assessment.entity';
import { MedicalEvaluation } from './medical-evaluations/entities/medical-evaluation.entity';
import { MedicalEvaluationRevision } from './medical-evaluations/entities/medical-evaluation-revision.entity';
import { MedicalEvaluationController } from './medical-evaluations/medical-evaluation.controller';
import { MedicalEvaluationService } from './medical-evaluations/medical-evaluation.service';
import { ControlMeasure } from '@modules/risk-management/control-measures/control-measure.entity';
import { StandardsController } from './standards/standards.controller';
import { ComplianceCyclesModule } from './cycles/compliance-cycles.module';
import { EvidenceModule } from '@modules/evidence/evidence.module';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { WorkArea } from '@modules/organization-structure/work-areas/work-area.entity';
import { Hazard } from '@modules/risk-management/hazards/hazard.entity';
import { LegalCalendarVersion } from './incidents/entities/legal-calendar-version.entity';
import { OperatingSchedule } from './incidents/entities/operating-schedule.entity';
import { WorkEventReport } from './incidents/entities/work-event-report.entity';
import { WorkEvent } from './incidents/entities/work-event.entity';
import { WorkEventsController } from './incidents/work-events.controller';
import { WorkEventsService } from './incidents/work-events.service';
import { WorkEventInvestigation } from './incidents/entities/work-event-investigation.entity';
import { InvestigationTeamParticipant } from './incidents/entities/investigation-team-participant.entity';
import { WorkEventInvestigationsService } from './incidents/work-event-investigations.service';
import { InvestigationCause } from './incidents/entities/investigation-cause.entity';
import { InvestigationAction } from './incidents/entities/investigation-action.entity';
import { WorkEventInvestigationAnalysisService } from './incidents/work-event-investigation-analysis.service';
import { InvestigationReview } from './incidents/entities/investigation-review.entity';
import { InvestigationAcceptance } from './incidents/entities/investigation-acceptance.entity';
import { InvestigationTransition } from './incidents/entities/investigation-transition.entity';
import { WorkEventInvestigationWorkflowService } from './incidents/work-event-investigation-workflow.service';
import { InvestigationSnapshotService } from './incidents/services/investigation-snapshot.service';
import { InvestigationAcceptanceTokenService } from './incidents/services/investigation-acceptance-token.service';
import { PublicInvestigationAcceptanceController } from './incidents/public-investigation-acceptance.controller';
import { InvestigationActionFollowUp } from './incidents/entities/investigation-action-follow-up.entity';
import { WorkEventInvestigationActionTrackingService } from './incidents/work-event-investigation-action-tracking.service';
import { CopasstPeriod } from './copasst/entities/copasst-period.entity';
import { CopasstElector } from './copasst/entities/copasst-elector.entity';
import { CopasstCandidate } from './copasst/entities/copasst-candidate.entity';
import { CopasstBallot } from './copasst/entities/copasst-ballot.entity';
import { CopasstMember } from './copasst/entities/copasst-member.entity';
import { CopasstCommitment } from './copasst/entities/copasst-commitment.entity';
import { CopasstMeetingMinute } from './copasst/entities/copasst-meeting-minute.entity';
import { CopasstMeeting } from './copasst/entities/copasst-meeting.entity';
import { CopasstReport } from './copasst/entities/copasst-report.entity';
import { CopasstTraining } from './copasst/entities/copasst-training.entity';
import {
  CopasstController,
  PublicCopasstElectionController,
} from './copasst/copasst.controller';
import { CopasstService } from './copasst/copasst.service';
import { CopasstVotingTokenService } from './copasst/copasst-voting-token.service';
import { CoexistencePeriod } from './workplace-coexistence/entities/coexistence-period.entity';
import { CoexistenceElector } from './workplace-coexistence/entities/coexistence-elector.entity';
import { CoexistenceCandidate } from './workplace-coexistence/entities/coexistence-candidate.entity';
import { CoexistenceBallot } from './workplace-coexistence/entities/coexistence-ballot.entity';
import { CoexistenceMember } from './workplace-coexistence/entities/coexistence-member.entity';
import { CoexistenceAggregateReport } from './workplace-coexistence/entities/coexistence-aggregate-report.entity';
import { CoexistenceCommitment } from './workplace-coexistence/entities/coexistence-commitment.entity';
import { CoexistenceMeetingMinute } from './workplace-coexistence/entities/coexistence-meeting-minute.entity';
import { CoexistenceMeeting } from './workplace-coexistence/entities/coexistence-meeting.entity';
import { CoexistenceTraining } from './workplace-coexistence/entities/coexistence-training.entity';
import {
  CoexistenceController,
  PublicCoexistenceElectionController,
} from './workplace-coexistence/coexistence.controller';
import { CoexistenceService } from './workplace-coexistence/coexistence.service';
import { CoexistenceVotingTokenService } from './workplace-coexistence/coexistence-voting-token.service';
import { ResourceAllocationApproval } from './resource-allocation/entities/resource-allocation-approval.entity';
import { ResourceAllocationItem } from './resource-allocation/entities/resource-allocation-item.entity';
import { ResourceAllocation } from './resource-allocation/entities/resource-allocation.entity';
import { ResourceAllocationController } from './resource-allocation/resource-allocation.controller';
import { ResourceAllocationService } from './resource-allocation/resource-allocation.service';
import { ResourceAllocationSnapshotService } from './resource-allocation/services/resource-allocation-snapshot.service';
import { SstPolicyDissemination } from './sst-policy/entities/sst-policy-dissemination.entity';
import { SstPolicyPublicationAcceptance } from './sst-policy/entities/sst-policy-publication-acceptance.entity';
import { SstPolicyReview } from './sst-policy/entities/sst-policy-review.entity';
import { SstPolicyVersion } from './sst-policy/entities/sst-policy-version.entity';
import { SstPolicyController } from './sst-policy/sst-policy.controller';
import { SstPolicyService } from './sst-policy/sst-policy.service';
import { SstPolicySnapshotService } from './sst-policy/services/sst-policy-snapshot.service';
import { ArchiveDocumentRecord } from './documentary-archive/entities/archive-document-record.entity';
import { ArchiveRetentionPolicyVersion } from './documentary-archive/entities/archive-retention-policy-version.entity';
import { DocumentaryArchiveController } from './documentary-archive/documentary-archive.controller';
import { DocumentaryArchiveService } from './documentary-archive/documentary-archive.service';
import { ManagementReviewAcceptance } from './management-review/entities/management-review-acceptance.entity';
import { ManagementReviewAuthority } from './management-review/entities/management-review-authority.entity';
import { ManagementReviewCommunication } from './management-review/entities/management-review-communication.entity';
import { ManagementReviewDecision } from './management-review/entities/management-review-decision.entity';
import { ManagementReviewTopic } from './management-review/entities/management-review-topic.entity';
import { ManagementReview } from './management-review/entities/management-review.entity';
import { ManagementReviewController } from './management-review/management-review.controller';
import { ManagementReviewService } from './management-review/management-review.service';
import { ManagementReviewSnapshotService } from './management-review/services/management-review-snapshot.service';
import { ManagementReviewSourceService } from './management-review/services/management-review-source.service';
import { HealthDiagnosis } from './health-diagnosis/entities/health-diagnosis.entity';
import { HealthDiagnosisController } from './health-diagnosis/health-diagnosis.controller';
import { HealthDiagnosisService } from './health-diagnosis/health-diagnosis.service';
import { OccupationalMedicineActivity } from './occupational-medicine/entities/occupational-medicine-activity.entity';
import { OccupationalMedicineController } from './occupational-medicine/occupational-medicine.controller';
import { OccupationalMedicineService } from './occupational-medicine/occupational-medicine.service';
import { MedicalRestriction } from './medical-restrictions/entities/medical-restriction.entity';
import { MedicalRestrictionRevision } from './medical-restrictions/entities/medical-restriction-revision.entity';
import { MedicalRestrictionController } from './medical-restrictions/medical-restriction.controller';
import { MedicalRestrictionService } from './medical-restrictions/medical-restriction.service';
import { MaintenanceAsset } from './maintenance/entities/maintenance-asset.entity';
import { MaintenanceExecution } from './maintenance/entities/maintenance-execution.entity';
import { MaintenancePlanRevision } from './maintenance/entities/maintenance-plan-revision.entity';
import { MaintenancePlan } from './maintenance/entities/maintenance-plan.entity';
import { MaintenanceController } from './maintenance/maintenance.controller';
import { MaintenanceService } from './maintenance/maintenance.service';
import { PpeDeliveryItem } from './ppe/entities/ppe-delivery-item.entity';
import { PpeDelivery } from './ppe/entities/ppe-delivery.entity';
import { PpeItem } from './ppe/entities/ppe-item.entity';
import { PpeMatrixEntry } from './ppe/entities/ppe-matrix-entry.entity';
import { PpeMatrixRevision } from './ppe/entities/ppe-matrix-revision.entity';
import { PpeReplacement } from './ppe/entities/ppe-replacement.entity';
import { PpeController } from './ppe/ppe.controller';
import { PpeService } from './ppe/ppe.service';
import { EmergencyPlanDissemination } from './emergency-plan/entities/emergency-plan-dissemination.entity';
import { EmergencyPlanReview } from './emergency-plan/entities/emergency-plan-review.entity';
import { EmergencyPlanVersion } from './emergency-plan/entities/emergency-plan-version.entity';
import { EmergencyPlanController } from './emergency-plan/emergency-plan.controller';
import { EmergencyPlanService } from './emergency-plan/emergency-plan.service';
import { EmergencyBrigadeVersion } from './emergency-brigade/entities/emergency-brigade-version.entity';
import { EmergencyBrigadeReadinessProfile } from './emergency-brigade/entities/emergency-brigade-readiness-profile.entity';
import { EmergencyBrigadeController } from './emergency-brigade/emergency-brigade.controller';
import { EmergencyBrigadeService } from './emergency-brigade/emergency-brigade.service';
import { EmergencyBrigadeReadinessService } from './emergency-brigade/emergency-brigade-readiness.service';
import { ComplianceDashboardController } from './dashboard/compliance-dashboard.controller';
import { ComplianceDashboardService } from './dashboard/compliance-dashboard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SstResponsible,
      User,
      LegalRepresentative,
      LegalRepresentativeActivation,
      DesignationAcceptance,
      Employee,
      Position,
      Company,
      RiskAssessment,
      SstTraining,
      TrainingParticipant,
      TrainingAttendanceLink,
      AnnualPlan,
      AnnualPlanActivity,
      AnnualPlanAcceptance,
      ComplianceCycle,
      StandardAssessment,
      MedicalEvaluation,
      MedicalEvaluationRevision,
      ControlMeasure,
      HighRiskPensionPeriod,
      WorkCenter,
      WorkArea,
      Hazard,
      LegalCalendarVersion,
      OperatingSchedule,
      WorkEvent,
      WorkEventReport,
      WorkEventInvestigation,
      InvestigationTeamParticipant,
      InvestigationCause,
      InvestigationAction,
      InvestigationActionFollowUp,
      InvestigationReview,
      InvestigationAcceptance,
      InvestigationTransition,
      CopasstPeriod,
      CopasstElector,
      CopasstCandidate,
      CopasstBallot,
      CopasstMember,
      CopasstMeeting,
      CopasstMeetingMinute,
      CopasstCommitment,
      CopasstTraining,
      CopasstReport,
      CoexistencePeriod,
      CoexistenceElector,
      CoexistenceCandidate,
      CoexistenceBallot,
      CoexistenceMember,
      CoexistenceMeeting,
      CoexistenceMeetingMinute,
      CoexistenceCommitment,
      CoexistenceTraining,
      CoexistenceAggregateReport,
      ResourceAllocation,
      ResourceAllocationItem,
      ResourceAllocationApproval,
      SstPolicyVersion,
      SstPolicyPublicationAcceptance,
      SstPolicyDissemination,
      SstPolicyReview,
      ArchiveRetentionPolicyVersion,
      ArchiveDocumentRecord,
      ManagementReview,
      ManagementReviewTopic,
      ManagementReviewDecision,
      ManagementReviewAuthority,
      ManagementReviewAcceptance,
      ManagementReviewCommunication,
      HealthDiagnosis,
      OccupationalMedicineActivity,
      MedicalRestriction,
      MedicalRestrictionRevision,
      MaintenanceAsset,
      MaintenancePlan,
      MaintenancePlanRevision,
      MaintenanceExecution,
      PpeItem,
      PpeMatrixEntry,
      PpeMatrixRevision,
      PpeDelivery,
      PpeDeliveryItem,
      PpeReplacement,
      EmergencyPlanVersion,
      EmergencyPlanDissemination,
      EmergencyPlanReview,
      EmergencyBrigadeVersion,
      EmergencyBrigadeReadinessProfile,
    ]),
    CompaniesModule,
    ComplianceCyclesModule,
    EvidenceModule,
  ],
  controllers: [
    ResponsibleSstController,
    LegalRepresentativeController,
    LegalRepresentativeActivationController,
    SocialSecurityPayrollController,
    TrainingController,
    PublicTrainingAttendanceController,
    AnnualPlanController,
    MedicalEvaluationController,
    StandardsController,
    WorkEventsController,
    PublicInvestigationAcceptanceController,
    CopasstController,
    PublicCopasstElectionController,
    CoexistenceController,
    PublicCoexistenceElectionController,
    ResourceAllocationController,
    SstPolicyController,
    DocumentaryArchiveController,
    ManagementReviewController,
    HealthDiagnosisController,
    OccupationalMedicineController,
    MedicalRestrictionController,
    MaintenanceController,
    PpeController,
    EmergencyPlanController,
    EmergencyBrigadeController,
    ComplianceDashboardController,
  ],
  providers: [
    ResponsibleSstService,
    ResponsibleProfileEvaluatorService,
    LegalRepresentativeService,
    DesignationService,
    ActivationTokenService,
    DesignationSnapshotService,
    SocialSecurityPayrollService,
    TrainingService,
    TrainingAttendanceTokenService,
    AnnualPlanService,
    AnnualPlanSnapshotService,
    StandardImprovementService,
    MedicalEvaluationService,
    WorkEventsService,
    WorkEventInvestigationsService,
    WorkEventInvestigationAnalysisService,
    WorkEventInvestigationWorkflowService,
    InvestigationSnapshotService,
    InvestigationAcceptanceTokenService,
    WorkEventInvestigationActionTrackingService,
    CopasstService,
    CopasstVotingTokenService,
    CoexistenceService,
    CoexistenceVotingTokenService,
    ResourceAllocationService,
    ResourceAllocationSnapshotService,
    SstPolicyService,
    SstPolicySnapshotService,
    DocumentaryArchiveService,
    ManagementReviewService,
    ManagementReviewSnapshotService,
    ManagementReviewSourceService,
    HealthDiagnosisService,
    OccupationalMedicineService,
    MedicalRestrictionService,
    MaintenanceService,
    PpeService,
    EmergencyPlanService,
    EmergencyBrigadeService,
    EmergencyBrigadeReadinessService,
    ComplianceDashboardService,
  ],
})
export class ComplianceModule {}
