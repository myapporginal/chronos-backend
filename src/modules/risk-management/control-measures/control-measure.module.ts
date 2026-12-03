import { PrivateStorageModule } from '@modules/compliance/storage/private-storage.module';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RiskAssessment } from '../risk-assessment/risk-assessment.entity';
import { ControlMeasureController } from './control-measure.controller';
import { ControlMeasureEvidence } from './control-measure-evidence.entity';
import { ControlMeasure } from './control-measure.entity';
import { ControlMeasureService } from './control-measure.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ControlMeasure,
      ControlMeasureEvidence,
      RiskAssessment,
      Employee,
    ]),
    PrivateStorageModule,
  ],
  controllers: [ControlMeasureController],
  providers: [ControlMeasureService],
  exports: [TypeOrmModule],
})
export class ControlMeasureModule {}
