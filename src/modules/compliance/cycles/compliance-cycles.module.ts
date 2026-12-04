import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { ApplicabilityService } from '@modules/organization-structure/companies/services/applicability.service';
import { ComplianceCycleController } from './compliance-cycle.controller';
import { ComplianceCycleService } from './compliance-cycle.service';
import { ComplianceApplicabilityVersion } from './entities/compliance-applicability-version.entity';
import { ComplianceCycle } from './entities/compliance-cycle.entity';
import { StandardAssessmentHistory } from './entities/standard-assessment-history.entity';
import { StandardAssessment } from './entities/standard-assessment.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Company,
      ComplianceCycle,
      ComplianceApplicabilityVersion,
      StandardAssessment,
      StandardAssessmentHistory,
    ]),
  ],
  controllers: [ComplianceCycleController],
  providers: [ApplicabilityService, ComplianceCycleService],
  exports: [ComplianceCycleService],
})
export class ComplianceCyclesModule {}
