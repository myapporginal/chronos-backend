import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  InterventionLevel,
  RiskAcceptability,
  RiskStatus,
} from '../../common/utils/enums';

export class RiskAssessmentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) company_id!: string;
  @ApiProperty({ format: 'uuid' }) work_center_id!: string;
  @ApiProperty() work_center_name!: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  work_area_id!: string | null;
  @ApiPropertyOptional({ nullable: true }) work_area_name!: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  position_id!: string | null;
  @ApiPropertyOptional({ nullable: true }) position_name!: string | null;
  @ApiProperty({ format: 'uuid' }) hazard_id!: string;
  @ApiProperty() hazard_name!: string;
  @ApiProperty() hazard_family_name!: string;
  @ApiProperty({ format: 'uuid' }) responsible_id!: string;
  @ApiProperty() responsible_name!: string;
  @ApiProperty() process_name!: string;
  @ApiProperty() activity!: string;
  @ApiProperty() is_routine!: boolean;
  @ApiProperty() workers_exposed!: number;
  @ApiPropertyOptional({ nullable: true }) existing_controls!: string | null;
  @ApiProperty() nd!: number;
  @ApiProperty() ne!: number;
  @ApiProperty() np!: number;
  @ApiProperty() nc!: number;
  @ApiProperty() nr!: number;
  @ApiProperty({ enum: InterventionLevel })
  intervention_level!: InterventionLevel;
  @ApiProperty({ enum: RiskAcceptability })
  acceptability!: RiskAcceptability;
  @ApiProperty({ enum: RiskStatus }) status!: RiskStatus;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  last_review_date!: string | null;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  next_review_date!: string | null;
  @ApiProperty() review_overdue!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
}

export class RiskCatalogWorkCenterDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class RiskCatalogWorkAreaDto extends RiskCatalogWorkCenterDto {
  @ApiProperty({ format: 'uuid' }) work_center_id!: string;
}

export class RiskCatalogPositionDto extends RiskCatalogWorkAreaDto {}

export class RiskCatalogHazardDto extends RiskCatalogWorkCenterDto {
  @ApiProperty() family_name!: string;
  @ApiPropertyOptional({ nullable: true }) possible_effects!: string | null;
}

export class RiskAssessmentCatalogDto {
  @ApiProperty({ type: [RiskCatalogWorkCenterDto] })
  work_centers!: RiskCatalogWorkCenterDto[];
  @ApiProperty({ type: [RiskCatalogWorkAreaDto] })
  work_areas!: RiskCatalogWorkAreaDto[];
  @ApiProperty({ type: [RiskCatalogPositionDto] })
  positions!: RiskCatalogPositionDto[];
  @ApiProperty({ type: [RiskCatalogHazardDto] })
  hazards!: RiskCatalogHazardDto[];
}

export class RiskAssessmentListApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: [RiskAssessmentResponseDto] })
  data!: RiskAssessmentResponseDto[];
  @ApiProperty({ type: Object, nullable: true }) metadata!: object | null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}

export class RiskAssessmentSavedApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: RiskAssessmentResponseDto })
  data!: RiskAssessmentResponseDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}

export class RiskAssessmentCatalogApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: RiskAssessmentCatalogDto })
  data!: RiskAssessmentCatalogDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}
