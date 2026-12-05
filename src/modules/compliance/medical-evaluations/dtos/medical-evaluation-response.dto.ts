import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MedicalEvaluationAccessLevel } from '../services/medical-evaluation-access';
import { MedicalEvaluationDueStatus } from '../services/medical-evaluation-evaluator';
import {
  MedicalAptitude,
  MedicalEvaluationType,
  MedicalProviderQualification,
} from '../types/medical-evaluation.types';

class MedicalEvaluationEvidenceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() original_name!: string;
  @ApiProperty() mime_type!: string;
  @ApiProperty() size_bytes!: number;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) uploaded_at!: Date;
}

class MedicalEvaluationWorkerDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty() document_number!: string;
  @ApiProperty() is_active!: boolean;
}

class MedicalEvaluationRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) employee_id!: string;
  @ApiProperty({ enum: MedicalEvaluationType }) type!: MedicalEvaluationType;
  @ApiProperty({ type: String, format: 'date' }) evaluation_date!: string;
  @ApiProperty() provider_name!: string;
  @ApiProperty() provider_license!: string;
  @ApiProperty({ enum: MedicalProviderQualification })
  provider_qualification!: MedicalProviderQualification;
  @ApiPropertyOptional({ nullable: true })
  provider_department!: string | null;
  @ApiPropertyOptional({ nullable: true })
  provider_experience_months!: number | null;
  @ApiPropertyOptional({ nullable: true })
  provider_health_authority_registration!: string | null;
  @ApiProperty({ enum: MedicalAptitude }) aptitude!: MedicalAptitude;
  @ApiPropertyOptional({ nullable: true }) recommendations!: string | null;
  @ApiPropertyOptional({ nullable: true }) restrictions!: string | null;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  next_evaluation_date!: string | null;
  @ApiProperty() version!: number;
  @ApiProperty() is_latest_for_worker!: boolean;
  @ApiPropertyOptional({ enum: MedicalEvaluationDueStatus, nullable: true })
  due_status!: MedicalEvaluationDueStatus | null;
  @ApiPropertyOptional({ type: MedicalEvaluationEvidenceDto, nullable: true })
  evidence!: MedicalEvaluationEvidenceDto | null;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: Date;
}

export class MedicalEvaluationOverviewDto {
  @ApiProperty({ enum: MedicalEvaluationAccessLevel })
  access_level!: MedicalEvaluationAccessLevel;
  @ApiProperty({ type: Object }) summary!: object;
  @ApiPropertyOptional({ type: [MedicalEvaluationWorkerDto], nullable: true })
  workers!: MedicalEvaluationWorkerDto[] | null;
  @ApiPropertyOptional({ type: [MedicalEvaluationRecordDto], nullable: true })
  evaluations!: MedicalEvaluationRecordDto[] | null;
  @ApiProperty() privacy_notice!: string;
  @ApiProperty() validation_scope!: string;
}

export class MedicalEvaluationOverviewApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: MedicalEvaluationOverviewDto })
  data!: MedicalEvaluationOverviewDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}

class MedicalEvaluationRevisionDto {
  @ApiProperty() version!: number;
  @ApiProperty({ type: Object }) snapshot!: object;
  @ApiProperty({ type: String, format: 'date-time' }) changed_at!: Date;
  @ApiProperty() changed_by!: string;
}

export class MedicalEvaluationHistoryApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: [MedicalEvaluationRevisionDto] })
  data!: MedicalEvaluationRevisionDto[];
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}
