import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ControlHierarchyLevel,
  ControlMeasureSource,
  ControlStatus,
  InterventionLevel,
} from '../../common/utils/enums';

export class ControlMeasureEvidenceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() original_name!: string;
  @ApiProperty() mime_type!: string;
  @ApiProperty() size_bytes!: number;
  @ApiProperty() version!: number;
  @ApiProperty() is_current!: boolean;
  @ApiProperty() uploaded_by_name!: string;
  @ApiProperty({ type: String, format: 'date-time' }) uploaded_at!: Date;
}

export class ControlMeasureRiskDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() hazard_name!: string;
  @ApiProperty() process_name!: string;
  @ApiProperty() activity!: string;
  @ApiProperty() work_center_name!: string;
  @ApiProperty({ enum: InterventionLevel })
  intervention_level!: InterventionLevel;
  @ApiProperty() nr!: number;
  @ApiProperty() measure_count!: number;
  @ApiProperty() requires_measure!: boolean;
  @ApiProperty() has_measure!: boolean;
}

export class ControlMeasureDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: ControlMeasureRiskDto }) risk!: ControlMeasureRiskDto;
  @ApiProperty({ enum: ControlHierarchyLevel })
  hierarchy_level!: ControlHierarchyLevel;
  @ApiProperty() description!: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  responsible_employee_id!: string | null;
  @ApiPropertyOptional({ nullable: true }) responsible_name!: string | null;
  @ApiProperty({ type: String, format: 'date' }) due_date!: string;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  completion_date!: string | null;
  @ApiProperty({ enum: ControlStatus }) status!: ControlStatus;
  @ApiProperty() is_overdue!: boolean;
  @ApiProperty() can_complete!: boolean;
  @ApiPropertyOptional({ minimum: 1, maximum: 5, nullable: true })
  effectiveness_rating!: number | null;
  @ApiProperty({ enum: ControlMeasureSource }) source!: ControlMeasureSource;
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  source_id!: string | null;
  @ApiPropertyOptional({ type: ControlMeasureEvidenceDto, nullable: true })
  current_evidence!: ControlMeasureEvidenceDto | null;
  @ApiProperty({ type: [ControlMeasureEvidenceDto] })
  evidence_history!: ControlMeasureEvidenceDto[];
}

export class ControlMeasureWorkerDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() document_number!: string;
}

export class ControlMeasureSummaryDto {
  @ApiProperty() total!: number;
  @ApiProperty() pending!: number;
  @ApiProperty() completed!: number;
  @ApiProperty() overdue!: number;
  @ApiProperty() unassigned!: number;
  @ApiProperty() priority_risks!: number;
  @ApiProperty() uncovered_priority_risks!: number;
}

export class ControlMeasureOverviewDto {
  @ApiProperty({ type: [ControlMeasureRiskDto] })
  risks!: ControlMeasureRiskDto[];
  @ApiProperty({ type: [ControlMeasureDto] }) measures!: ControlMeasureDto[];
  @ApiProperty({ type: [ControlMeasureWorkerDto] })
  workers!: ControlMeasureWorkerDto[];
  @ApiProperty({ type: ControlMeasureSummaryDto })
  summary!: ControlMeasureSummaryDto;
  @ApiProperty() validation_scope!: string;
}

export class ControlMeasureOverviewApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: ControlMeasureOverviewDto })
  data!: ControlMeasureOverviewDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}
