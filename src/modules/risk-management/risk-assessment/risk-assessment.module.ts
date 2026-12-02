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

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RiskAssessment,
      ControlMeasure,
      WorkCenter,
      WorkArea,
      Position,
      Hazard,
    ]),
  ],
  controllers: [RiskAssessmentController],
  providers: [RiskAssessmentService],
})
export class RiskAssessmentModule {}
