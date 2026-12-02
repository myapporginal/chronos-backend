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
import { RiskMatrixArlEvidence } from './entities/risk-matrix-arl-evidence.entity';
import { RiskMatrixParticipant } from './entities/risk-matrix-participant.entity';
import { RiskMatrixReviewTrigger } from './entities/risk-matrix-review-trigger.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { PrivateStorageModule } from '@modules/compliance/storage/private-storage.module';
import { RiskMatrixAssuranceController } from './risk-matrix-assurance.controller';
import { RiskMatrixAssuranceService } from './risk-matrix-assurance.service';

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
      RiskMatrixArlEvidence,
      RiskMatrixParticipant,
      RiskMatrixReviewTrigger,
      Employee,
    ]),
    PrivateStorageModule,
  ],
  controllers: [RiskAssessmentController, RiskMatrixAssuranceController],
  providers: [
    RiskAssessmentService,
    RiskMatrixWorkflowService,
    RiskMatrixAssuranceService,
  ],
})
export class RiskAssessmentModule {}
