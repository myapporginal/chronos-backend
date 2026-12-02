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
    ]),
    CompaniesModule,
  ],
  controllers: [
    ResponsibleSstController,
    LegalRepresentativeController,
    LegalRepresentativeActivationController,
    SocialSecurityPayrollController,
  ],
  providers: [
    ResponsibleSstService,
    ResponsibleProfileEvaluatorService,
    LegalRepresentativeService,
    DesignationService,
    ActivationTokenService,
    DesignationSnapshotService,
    SocialSecurityPayrollService,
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
