import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EducationLevel, EvidenceType } from '../types/responsible-sst.types';
import {
  DesignationStateDto,
  LegalRepresentativeDto,
} from '../../legal-representative/dtos/legal-representative-response.dto';

export class ResponsibleProfileDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Ana Torres' })
  full_name!: string;

  @ApiProperty({ example: 'CC' })
  document_type!: string;

  @ApiProperty({ example: '1030123456' })
  document_number!: string;

  @ApiProperty({ enum: EducationLevel })
  education_level!: EducationLevel;

  @ApiProperty({ example: 'SST-2048' })
  license_number!: string;

  @ApiProperty({ type: String, format: 'date' })
  license_expires_at!: string;

  @ApiProperty({ type: String, format: 'date' })
  course_50_hours_completed_at!: string;

  @ApiProperty({ example: 18 })
  experience_months!: number;

  @ApiProperty({ type: String, format: 'date' })
  designation_date!: string;
}

export class ResponsibleEvidenceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: EvidenceType })
  evidence_type!: EvidenceType;

  @ApiProperty({ example: 'licencia-sst.pdf' })
  original_name!: string;

  @ApiProperty({ example: 'application/pdf' })
  mime_type!: string;

  @ApiProperty({ example: 245760 })
  size_bytes!: number;

  @ApiProperty({ example: 2 })
  version!: number;

  @ApiProperty()
  is_current!: boolean;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class ResponsibleAlertDto {
  @ApiProperty({
    enum: ['LICENSE_EXPIRED', 'LICENSE_EXPIRING', 'INSUFFICIENT_EXPERIENCE'],
  })
  code!: string;

  @ApiProperty({ enum: ['warning', 'critical'] })
  level!: string;

  @ApiProperty()
  message!: string;
}

export class ResponsibleEvaluationDto {
  @ApiProperty({ enum: ['incomplete', 'ready_for_review'] })
  status!: string;

  @ApiProperty({ minimum: 0, maximum: 100 })
  completion_percentage!: number;

  @ApiProperty({ type: [String] })
  missing_fields!: string[];

  @ApiProperty({ enum: EvidenceType, isArray: true })
  missing_evidence_types!: EvidenceType[];

  @ApiProperty({ type: [ResponsibleAlertDto] })
  alerts!: ResponsibleAlertDto[];

  @ApiProperty({ type: Boolean })
  can_design_current_scope!: boolean;

  @ApiProperty({
    enum: ['article_3', 'article_9', 'article_16'],
  })
  validation_scope!: string;
}

class ResponsibleStandardContextDto {
  @ApiProperty({ enum: [3, 9, 16] })
  applicable_article!: number;

  @ApiProperty({ type: [String], example: ['ART9-01'] })
  standard_codes!: string[];
}

export class ResponsibleOverviewDto {
  @ApiPropertyOptional({ type: ResponsibleProfileDto, nullable: true })
  profile!: ResponsibleProfileDto | null;

  @ApiProperty({ type: [ResponsibleEvidenceDto] })
  evidence!: ResponsibleEvidenceDto[];

  @ApiProperty({ type: ResponsibleEvaluationDto })
  evaluation!: ResponsibleEvaluationDto;

  @ApiProperty({ type: ResponsibleStandardContextDto })
  standard_context!: ResponsibleStandardContextDto;

  @ApiPropertyOptional({ type: LegalRepresentativeDto, nullable: true })
  legal_representative!: LegalRepresentativeDto | null;

  @ApiProperty({ type: DesignationStateDto })
  designation!: DesignationStateDto;
}

export class ResponsibleOverviewApiResponseDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: ResponsibleOverviewDto })
  data!: ResponsibleOverviewDto;

  @ApiProperty({ type: Object, nullable: true, example: null })
  metadata!: null;

  @ApiProperty({ type: Object, nullable: true, example: null })
  errors!: null;
}

export class PhaseOneStandardDto {
  @ApiProperty({ example: 'ART3-01' })
  code!: string;

  @ApiProperty({ example: 1 })
  order!: number;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  purpose!: string;

  @ApiProperty()
  evidence_summary!: string;
}

export class PhaseOneStandardsApiResponseDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: [PhaseOneStandardDto] })
  data!: PhaseOneStandardDto[];

  @ApiProperty({ type: Object, nullable: true, example: null })
  metadata!: null;

  @ApiProperty({ type: Object, nullable: true, example: null })
  errors!: null;
}
