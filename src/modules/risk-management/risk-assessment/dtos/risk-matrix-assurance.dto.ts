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
import type {
  ArlEvidenceStatus,
  MatrixReviewStatus,
} from '../services/risk-matrix-assurance-policy';
import {
  MatrixParticipantRole,
  MatrixReviewTriggerType,
} from '../types/risk-matrix-assurance.types';

export class UploadRiskMatrixArlEvidenceDto {
  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'visit_date' })
  @IsDateString({}, { message: 'La fecha de acompañamiento no es válida.' })
  visitDate!: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class RegisterRiskMatrixParticipationDto {
  @ApiProperty({ enum: MatrixParticipantRole })
  @IsEnum(MatrixParticipantRole, {
    message: 'El tipo de participante no es válido.',
  })
  role!: MatrixParticipantRole;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'employee_id' })
  @IsOptional()
  @IsUUID('4', { message: 'El trabajador seleccionado no es válido.' })
  employeeId?: string;

  @ApiPropertyOptional({ maxLength: 180, nullable: true })
  @Expose({ name: 'participant_name' })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  participantName?: string;

  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'participated_at' })
  @IsDateString({}, { message: 'La fecha de participación no es válida.' })
  participatedAt!: string;

  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  contribution?: string;
}

export class ReportRiskMatrixChangeDto {
  @ApiProperty({ enum: MatrixReviewTriggerType })
  @IsEnum(MatrixReviewTriggerType, {
    message: 'El tipo de cambio no es válido.',
  })
  type!: MatrixReviewTriggerType;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty({ message: 'Describe el cambio que requiere revisar la matriz.' })
  @MaxLength(1000)
  description!: string;

  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'detected_at' })
  @IsDateString({}, { message: 'La fecha del cambio no es válida.' })
  detectedAt!: string;
}

export class RiskMatrixArlEvidenceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() matrix_version!: number;
  @ApiProperty() file_version!: number;
  @ApiProperty() is_current!: boolean;
  @ApiProperty() original_name!: string;
  @ApiProperty() mime_type!: string;
  @ApiProperty() size_bytes!: number;
  @ApiProperty({ type: String, format: 'date' }) visit_date!: string;
  @ApiPropertyOptional({ nullable: true }) notes!: string | null;
  @ApiProperty() uploaded_by_name!: string;
  @ApiProperty({ type: String, format: 'date-time' }) uploaded_at!: Date;
}

export class RiskMatrixParticipantDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() matrix_version!: number;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) employee_id!:
    | string
    | null;
  @ApiProperty() participant_name!: string;
  @ApiProperty({ enum: MatrixParticipantRole }) role!: MatrixParticipantRole;
  @ApiProperty({ type: String, format: 'date' }) participated_at!: string;
  @ApiPropertyOptional({ nullable: true }) contribution!: string | null;
  @ApiProperty() registered_by_name!: string;
}

export class RiskMatrixReviewTriggerDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() matrix_version!: number;
  @ApiProperty({ enum: MatrixReviewTriggerType })
  type!: MatrixReviewTriggerType;
  @ApiProperty() description!: string;
  @ApiProperty({ type: String, format: 'date' }) detected_at!: string;
  @ApiProperty() is_open!: boolean;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  resolved_at!: Date | null;
  @ApiPropertyOptional({ nullable: true }) resolved_by_version!: number | null;
  @ApiProperty() reported_by_name!: string;
}

export class RiskMatrixWorkerDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() document_number!: string;
}

export class RiskMatrixAssuranceDto {
  @ApiProperty({ enum: ['pending', 'registered'] })
  arl_evidence_status!: ArlEvidenceStatus;
  @ApiPropertyOptional({ type: RiskMatrixArlEvidenceDto, nullable: true })
  current_arl_evidence!: RiskMatrixArlEvidenceDto | null;
  @ApiProperty({ type: [RiskMatrixArlEvidenceDto] })
  arl_evidence_history!: RiskMatrixArlEvidenceDto[];
  @ApiProperty({ type: [RiskMatrixParticipantDto] })
  participation!: RiskMatrixParticipantDto[];
  @ApiProperty({
    enum: [
      'not_started',
      'current',
      'due_soon',
      'overdue',
      'revision_in_progress',
      'change_reported',
    ],
  })
  review_status!: MatrixReviewStatus;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  next_review_date!: string | null;
  @ApiProperty({ type: [RiskMatrixReviewTriggerDto] })
  review_triggers!: RiskMatrixReviewTriggerDto[];
  @ApiProperty({ type: [RiskMatrixWorkerDto] }) workers!: RiskMatrixWorkerDto[];
  @ApiProperty() validation_scope!: string;
}

export class RiskMatrixAssuranceApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: RiskMatrixAssuranceDto }) data!: RiskMatrixAssuranceDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}
