import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { EvidenceLink } from '@modules/evidence/entities/evidence-link.entity';
import { EvidenceVersion } from '@modules/evidence/entities/evidence-version.entity';
import { ApplicabilityService } from '@modules/organization-structure/companies/services/applicability.service';
import { ComplianceCycleController } from './compliance-cycle.controller';
import { ComplianceCycleService } from './compliance-cycle.service';
import { ComplianceApplicabilityVersion } from './entities/compliance-applicability-version.entity';
import { ComplianceCycle } from './entities/compliance-cycle.entity';
import { StandardAssessmentHistory } from './entities/standard-assessment-history.entity';
import { StandardAssessment } from './entities/standard-assessment.entity';
import { StandardResponsibilityHistory } from './entities/standard-responsibility-history.entity';
import { SharedStandardContextService } from './services/shared-standard-context.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Company,
      ComplianceCycle,
      ComplianceApplicabilityVersion,
      StandardAssessment,
      StandardAssessmentHistory,
      StandardResponsibilityHistory,
      Employee,
      EvidenceVersion,
      EvidenceLink,
    ]),
  ],
  controllers: [ComplianceCycleController],
  providers: [
    ApplicabilityService,
    ComplianceCycleService,
    SharedStandardContextService,
  ],
  exports: [ComplianceCycleService, SharedStandardContextService],
})
export class ComplianceCyclesModule {}
