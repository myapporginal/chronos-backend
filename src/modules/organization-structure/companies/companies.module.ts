import { Module } from '@nestjs/common';
import { CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from './companies.entity';
import { User } from '@modules/access-control/users/user.entity';
import { ApplicabilityService } from './services/applicability.service';
import { ComplianceCyclesModule } from '@modules/compliance/cycles/compliance-cycles.module';

@Module({
  imports: [TypeOrmModule.forFeature([Company, User]), ComplianceCyclesModule],
  controllers: [CompaniesController],
  providers: [CompaniesService, ApplicabilityService],
  exports: [CompaniesService, ApplicabilityService],
})
export class CompaniesModule {}
