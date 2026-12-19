import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AnnualPlanStatus,
  PlanActivitySource,
  PlanActivityStatus,
} from '../types/annual-plan.types';

class AnnualPlanEvidenceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() original_name!: string;
  @ApiProperty() mime_type!: string;
  @ApiProperty() size_bytes!: number;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) uploaded_at!: Date;
}

class AnnualPlanActivityDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() objective!: string;
  @ApiProperty() goal!: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  responsible_employee_id!: string | null;
  @ApiProperty() responsible_name!: string;
  @ApiProperty() resources!: string;
  @ApiProperty({ type: String, format: 'date' }) start_date!: string;
  @ApiProperty({ type: String, format: 'date' }) due_date!: string;
  @ApiProperty({ enum: PlanActivityStatus }) status!: PlanActivityStatus;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  completion_date!: string | null;
  @ApiProperty({ enum: PlanActivitySource }) source!: PlanActivitySource;
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  source_id!: string | null;
  @ApiPropertyOptional({
    nullable: true,
    example: {
      standard_code: 'ART9-07',
      assessment_version: 3,
      finding: 'La política aún no tiene aprobación firmada.',
      reviewed_at: '2026-12-19T15:00:00.000Z',
    },
  })
  source_snapshot!: object | null;
  @ApiProperty() is_overdue!: boolean;
  @ApiPropertyOptional({ type: AnnualPlanEvidenceDto, nullable: true })
  evidence!: AnnualPlanEvidenceDto | null;
}

class AnnualPlanSuggestionDto {
  @ApiProperty({
    enum: [
      PlanActivitySource.TRAINING,
      PlanActivitySource.PRIORITY_RISK,
      PlanActivitySource.CONTROL_MEASURE,
      PlanActivitySource.INVESTIGATION_ACTION,
      PlanActivitySource.STANDARD_ASSESSMENT,
    ],
  })
  source!: string;
  @ApiProperty({ format: 'uuid' }) source_id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() objective!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ type: String, format: 'date' }) suggested_due_date!: string;
}

class AnnualPlanCurrentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() year!: number;
  @ApiProperty() general_objective!: string;
  @ApiProperty() general_goal!: string;
  @ApiProperty() current_version!: number;
  @ApiProperty({ enum: AnnualPlanStatus }) status!: AnnualPlanStatus;
  @ApiProperty({ type: [AnnualPlanActivityDto] })
  activities!: AnnualPlanActivityDto[];
}

export class AnnualPlanOverviewDto {
  @ApiProperty() year!: number;
  @ApiPropertyOptional({ type: AnnualPlanCurrentDto, nullable: true })
  plan!: AnnualPlanCurrentDto | null;
  @ApiProperty({ type: [AnnualPlanSuggestionDto] })
  suggestions!: AnnualPlanSuggestionDto[];
  @ApiProperty({ type: [Object] }) workers!: object[];
  @ApiProperty({ type: Object }) summary!: object;
  @ApiProperty({ type: Object }) acceptance!: object;
  @ApiProperty() validation_scope!: string;
}

export class AnnualPlanOverviewApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: AnnualPlanOverviewDto }) data!: AnnualPlanOverviewDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}
