import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ControlHierarchyLevel } from '@modules/risk-management/common/utils/enums';
import {
  InvestigationActionEffectiveness,
  InvestigationActionStatus,
} from '../types/work-event.types';

export class RecordInvestigationActionFollowUpDto {
  @ApiProperty({ enum: InvestigationActionStatus })
  @IsEnum(InvestigationActionStatus)
  status!: InvestigationActionStatus;

  @ApiProperty({ format: 'date' })
  @Expose({ name: 'followed_on' })
  @IsDateString({}, { message: 'La fecha de seguimiento no es válida.' })
  followedOn!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  note!: string;

  @ApiPropertyOptional({
    enum: InvestigationActionEffectiveness,
    nullable: true,
  })
  @IsOptional()
  @IsEnum(InvestigationActionEffectiveness)
  effectiveness?: InvestigationActionEffectiveness;
}

export class LinkInvestigationActionControlDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @Expose({ name: 'control_measure_id' })
  @IsOptional()
  @IsUUID('4')
  controlMeasureId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @Expose({ name: 'risk_assessment_id' })
  @IsOptional()
  @IsUUID('4')
  riskAssessmentId?: string;

  @ApiPropertyOptional({ enum: ControlHierarchyLevel })
  @Expose({ name: 'hierarchy_level' })
  @IsOptional()
  @IsEnum(ControlHierarchyLevel)
  hierarchyLevel?: ControlHierarchyLevel;
}

export class ScheduleInvestigationActionDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @Expose({ name: 'annual_plan_activity_id' })
  @IsOptional()
  @IsUUID('4')
  annualPlanActivityId?: string;
}
