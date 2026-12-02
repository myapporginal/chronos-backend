import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigService } from '@config/app.config';
import { CompaniesModule } from '@modules/organization-structure/companies/companies.module';
import { ResponsibleEvidence } from './responsible-sst/entities/responsible-evidence.entity';
import { SstResponsible } from './responsible-sst/entities/sst-responsible.entity';
import { ResponsibleSstController } from './responsible-sst/responsible-sst.controller';
import { ResponsibleSstService } from './responsible-sst/responsible-sst.service';
import { ResponsibleProfileEvaluatorService } from './responsible-sst/services/responsible-profile-evaluator.service';
import { LocalPrivateStorageService } from './storage/local-private-storage.service';
import { PrivateStoragePort } from './storage/private-storage.port';
import { PRIVATE_STORAGE_ROOT } from './storage/storage.constants';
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
import { PayrollEvidence } from './social-security/entities/payroll-evidence.entity';
import { SocialSecurityPayrollController } from './social-security/social-security-payroll.controller';
import { SocialSecurityPayrollService } from './social-security/social-security-payroll.service';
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
import { AnnualPlanEvidence } from './annual-plan/entities/annual-plan-evidence.entity';
import { AnnualPlanAcceptance } from './annual-plan/entities/annual-plan-acceptance.entity';
import { AnnualPlanController } from './annual-plan/annual-plan.controller';
import { AnnualPlanService } from './annual-plan/annual-plan.service';
import { AnnualPlanSnapshotService } from './annual-plan/services/annual-plan-snapshot.service';
import { MedicalEvaluation } from './medical-evaluations/entities/medical-evaluation.entity';
import { MedicalEvaluationEvidence } from './medical-evaluations/entities/medical-evaluation-evidence.entity';
import { MedicalEvaluationRevision } from './medical-evaluations/entities/medical-evaluation-revision.entity';
import { MedicalEvaluationController } from './medical-evaluations/medical-evaluation.controller';
import { MedicalEvaluationService } from './medical-evaluations/medical-evaluation.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SstResponsible,
      ResponsibleEvidence,
      User,
      LegalRepresentative,
      LegalRepresentativeActivation,
      DesignationAcceptance,
      Employee,
      PayrollEvidence,
      Company,
      RiskAssessment,
      SstTraining,
      TrainingParticipant,
      TrainingAttendanceLink,
      AnnualPlan,
      AnnualPlanActivity,
      AnnualPlanEvidence,
      AnnualPlanAcceptance,
      MedicalEvaluation,
      MedicalEvaluationEvidence,
      MedicalEvaluationRevision,
    ]),
    CompaniesModule,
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
    MedicalEvaluationService,
    {
      provide: PRIVATE_STORAGE_ROOT,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => config.privateStoragePath(),
    },
    {
      provide: PrivateStoragePort,
      useClass: LocalPrivateStorageService,
    },
  ],
})
export class ComplianceModule {}
