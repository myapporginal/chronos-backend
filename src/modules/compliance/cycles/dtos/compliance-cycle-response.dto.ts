import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ComplianceCycleStatus,
  StandardPreparationStatus,
  StandardSelfAssessmentStatus,
} from '../types/compliance-cycle.types';

class ApplicabilityVersionResponseDto {
  @ApiProperty() version!: number;
  @ApiProperty() employee_count!: number;
  @ApiProperty() risk_class!: number;
  @ApiProperty() applicable_article!: number;
  @ApiProperty() applicable_standard_count!: number;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: Date;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  effective_to!: Date | null;
}

class StandardAssessmentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() standard_code!: string;
  @ApiProperty({ enum: StandardPreparationStatus })
  preparation_status!: StandardPreparationStatus;
  @ApiProperty({ enum: StandardSelfAssessmentStatus })
  self_assessment_status!: StandardSelfAssessmentStatus;
  @ApiPropertyOptional({ nullable: true }) observation!: string | null;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  reviewed_at!: Date | null;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        version_id: { type: 'string', format: 'uuid' },
        document_id: { type: 'string', format: 'uuid' },
        original_name: { type: 'string' },
        version: { type: 'number' },
        content_hash: { type: 'string' },
        classification: { type: 'string' },
      },
    },
  })
  selected_evidence!: Array<{
    version_id: string;
    document_id: string;
    original_name: string;
    version: number;
    content_hash: string;
    classification: string;
  }>;
  @ApiProperty({
    example: {
      overdue_count: 0,
      due_soon_count: 1,
      without_expiry_count: 2,
      nearest_due_on: '2026-12-31',
    },
  })
  evidence_vigency!: {
    overdue_count: number;
    due_soon_count: number;
    without_expiry_count: number;
    nearest_due_on: string | null;
  };
  @ApiPropertyOptional({
    nullable: true,
    example: {
      primary: {
        employee_id: 'df99e6de-af7a-4d41-9d60-bcd86eeb7c21',
        name: 'Ana Pérez',
      },
      collaborators: [],
      updated_at: '2026-12-18T15:00:00.000Z',
    },
  })
  responsibility!: {
    primary: { employee_id: string; name: string };
    collaborators: Array<{ employee_id: string; name: string }>;
    updated_at: Date;
  } | null;
}

export class ComplianceCycleResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() year!: number;
  @ApiProperty({ enum: ComplianceCycleStatus }) status!: ComplianceCycleStatus;
  @ApiProperty({ type: String, format: 'date' }) start_date!: string;
  @ApiProperty({ type: String, format: 'date' }) end_date!: string;
  @ApiProperty({ type: ApplicabilityVersionResponseDto })
  current_applicability!: ApplicabilityVersionResponseDto;
  @ApiProperty({ type: [ApplicabilityVersionResponseDto] })
  applicability_history!: ApplicabilityVersionResponseDto[];
  @ApiProperty({ type: [StandardAssessmentResponseDto] })
  assessments!: StandardAssessmentResponseDto[];
}

export class ComplianceCycleApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: ComplianceCycleResponseDto })
  data!: ComplianceCycleResponseDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}
