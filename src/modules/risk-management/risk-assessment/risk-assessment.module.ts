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
    ]),
  ],
  controllers: [RiskAssessmentController],
  providers: [RiskAssessmentService, RiskMatrixWorkflowService],
})
export class RiskAssessmentModule {}
