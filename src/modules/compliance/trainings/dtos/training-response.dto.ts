import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AttendanceMethod,
  TrainingModality,
  TrainingStatus,
  TrainingEvaluationResult,
} from '../types/training.types';

class TrainingWorkerDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty() document_number!: string;
  @ApiProperty() worker_type!: string;
}

class TrainingParticipantDto extends TrainingWorkerDto {
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  attended_at!: Date | null;
  @ApiPropertyOptional({ enum: AttendanceMethod, nullable: true })
  attendance_method!: AttendanceMethod | null;
  @ApiProperty({ enum: TrainingEvaluationResult })
  evaluation_result!: TrainingEvaluationResult;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  evaluated_at!: Date | null;
}

class PriorityRiskDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() hazard_name!: string;
  @ApiProperty() process_name!: string;
  @ApiProperty() activity!: string;
  @ApiProperty({ enum: ['I', 'II'] }) intervention_level!: string;
}

class TrainingCoverageDto {
  @ApiProperty() invited_count!: number;
  @ApiProperty() attended_count!: number;
  @ApiProperty() coverage_percentage!: number;
  @ApiProperty({
    enum: [
      'no_participants',
      'no_attendance',
      'partial_attendance',
      'attendance_registered',
    ],
  })
  evidence_status!: string;
}

class TrainingAttendanceLinkStateDto {
  @ApiProperty() active!: boolean;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  expires_at!: Date | null;
}

class TrainingDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() objective!: string;
  @ApiProperty({ type: String, format: 'date-time' }) scheduled_at!: Date;
  @ApiProperty() duration_minutes!: number;
  @ApiProperty({ enum: TrainingModality }) modality!: TrainingModality;
  @ApiPropertyOptional({ nullable: true }) location!: string | null;
  @ApiProperty() facilitator!: string;
  @ApiProperty({ enum: TrainingStatus }) status!: TrainingStatus;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  completed_at!: Date | null;
  @ApiProperty({ type: [TrainingParticipantDto] })
  participants!: TrainingParticipantDto[];
  @ApiProperty({ type: [PriorityRiskDto] }) risks!: PriorityRiskDto[];
  @ApiProperty({ type: TrainingCoverageDto }) coverage!: TrainingCoverageDto;
  @ApiProperty({ type: TrainingAttendanceLinkStateDto })
  attendance_link!: TrainingAttendanceLinkStateDto;
}

class TrainingSummaryDto {
  @ApiProperty() scheduled_count!: number;
  @ApiProperty() completed_count!: number;
  @ApiProperty() pending_attendance_count!: number;
  @ApiProperty() average_coverage_percentage!: number;
}

export class TrainingOverviewDto {
  @ApiProperty({ type: TrainingSummaryDto }) summary!: TrainingSummaryDto;
  @ApiProperty({ type: [TrainingDto] }) trainings!: TrainingDto[];
  @ApiProperty({ type: [TrainingWorkerDto] }) workers!: TrainingWorkerDto[];
  @ApiProperty({ type: [PriorityRiskDto] }) priority_risks!: PriorityRiskDto[];
  @ApiProperty({
    example:
      'Los indicadores reflejan registros de asistencia; no certifican el cumplimiento.',
  })
  validation_scope!: string;
}

export class TrainingOverviewApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: TrainingOverviewDto }) data!: TrainingOverviewDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}

export class AttendanceLinkDto {
  @ApiProperty() token!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
}

export class AttendanceLinkApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: AttendanceLinkDto }) data!: AttendanceLinkDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}

export class PublicTrainingPreviewDto {
  @ApiProperty() company_name!: string;
  @ApiProperty() title!: string;
  @ApiProperty() objective!: string;
  @ApiProperty({ type: String, format: 'date-time' }) scheduled_at!: Date;
  @ApiProperty({ enum: TrainingModality }) modality!: TrainingModality;
  @ApiPropertyOptional({ nullable: true }) location!: string | null;
  @ApiProperty() confirmation_open!: boolean;
  @ApiProperty() confirmation_statement!: string;
}

export class PublicTrainingPreviewApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: PublicTrainingPreviewDto })
  data!: PublicTrainingPreviewDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}

export class PublicAttendanceResultDto {
  @ApiProperty() first_name!: string;
  @ApiProperty({ enum: ['confirmed', 'already_confirmed'] }) result!: string;
  @ApiProperty({ type: String, format: 'date-time' }) attended_at!: Date;
}

export class PublicAttendanceResultApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: PublicAttendanceResultDto })
  data!: PublicAttendanceResultDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}
