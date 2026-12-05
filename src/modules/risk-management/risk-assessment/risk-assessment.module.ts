import { Module } from '@nestjs/common';
import { RiskAssessmentController } from './risk-assessment.controller';
import { RiskAssessmentService } from './risk-assessment.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RiskAssessment } from './risk-assessment.entity';
import { ControlMeasure } from '../control-measures/control-measure.entity';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { WorkArea } from '@modules/organization-structure/work-areas/work-area.entity';
import { Position } from '@modules/organization-structure/positions/position.entity';
import { Hazard } from '../hazards/hazard.entity';
import { SstResponsible } from '@modules/compliance/responsible-sst/entities/sst-responsible.entity';
import { RiskMatrix } from './entities/risk-matrix.entity';
import { RiskMatrixVersion } from './entities/risk-matrix-version.entity';
import { RiskMatrixWorkflowService } from './risk-matrix-workflow.service';
import { RiskMatrixParticipant } from './entities/risk-matrix-participant.entity';
import { RiskMatrixReviewTrigger } from './entities/risk-matrix-review-trigger.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { RiskMatrixAssuranceController } from './risk-matrix-assurance.controller';
import { RiskMatrixAssuranceService } from './risk-matrix-assurance.service';
import { EvidenceModule } from '@modules/evidence/evidence.module';
import { ComplianceCyclesModule } from '@modules/compliance/cycles/compliance-cycles.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RiskAssessment,
      ControlMeasure,
      WorkCenter,
      WorkArea,
      Position,
      Hazard,
      SstResponsible,
      RiskMatrix,
      RiskMatrixVersion,
      RiskMatrixParticipant,
      RiskMatrixReviewTrigger,
      Employee,
    ]),
    EvidenceModule,
    ComplianceCyclesModule,
  ],
  controllers: [RiskAssessmentController, RiskMatrixAssuranceController],
  providers: [
    RiskAssessmentService,
    RiskMatrixWorkflowService,
    RiskMatrixAssuranceService,
  ],
})
export class RiskAssessmentModule {}
