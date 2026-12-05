import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RiskAssessment } from '../risk-assessment/risk-assessment.entity';
import { ControlMeasureController } from './control-measure.controller';
import { ControlMeasure } from './control-measure.entity';
import { ControlMeasureService } from './control-measure.service';
import { EvidenceModule } from '@modules/evidence/evidence.module';
import { ComplianceCyclesModule } from '@modules/compliance/cycles/compliance-cycles.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ControlMeasure, RiskAssessment, Employee]),
    EvidenceModule,
    ComplianceCyclesModule,
  ],
  controllers: [ControlMeasureController],
  providers: [ControlMeasureService],
  exports: [TypeOrmModule],
})
export class ControlMeasureModule {}
