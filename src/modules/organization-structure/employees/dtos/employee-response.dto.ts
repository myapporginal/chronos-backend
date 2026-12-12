import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentType } from '@modules/access-control/common/utils/enums';
import { AffiliationStatus, WorkerType } from '../employee-affiliation';
import { EmployeeEducationLevel, ReportedSex } from '../employee-demographics';

class WorkerReferenceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Sede principal' })
  name!: string;
}

export class EmployeeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  work_center_id!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  position_id!: string | null;

  @ApiProperty({ example: 'María' })
  first_name!: string;

  @ApiProperty({ example: 'Pérez' })
  last_name!: string;

  @ApiProperty({ enum: DocumentType })
  document_type!: DocumentType;

  @ApiProperty({ example: '1030123456' })
  document_number!: string;

  @ApiProperty({ enum: WorkerType })
  worker_type!: WorkerType;

  @ApiPropertyOptional({ nullable: true, type: String })
  email!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  phone!: string | null;

  @ApiProperty({ type: String, format: 'date' })
  entry_date!: string;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date' })
  exit_date!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date' })
  birth_date!: string | null;

  @ApiPropertyOptional({ enum: ReportedSex, nullable: true })
  reported_sex!: ReportedSex | null;

  @ApiPropertyOptional({ enum: EmployeeEducationLevel, nullable: true })
  education_level!: EmployeeEducationLevel | null;

  @ApiPropertyOptional({ nullable: true, type: String, example: 'SURA' })
  eps_name!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, example: 'Protección' })
  afp_name!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, example: 'SURA' })
  arl_name!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date' })
  affiliation_checked_at!: string | null;

  @ApiProperty({ enum: AffiliationStatus })
  affiliation_status!: AffiliationStatus;

  @ApiProperty({ type: [String], example: ['afp_name'] })
  missing_affiliation_fields!: string[];

  @ApiProperty()
  is_active!: boolean;

  @ApiProperty({ type: WorkerReferenceDto })
  work_center!: WorkerReferenceDto;

  @ApiPropertyOptional({ type: WorkerReferenceDto, nullable: true })
  position!: WorkerReferenceDto | null;
}

class EmployeeResponseEnvelopeDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: Object, nullable: true, example: null })
  metadata!: object | null;

  @ApiProperty({ type: Object, nullable: true, example: null })
  errors!: null;
}

export class EmployeeListApiResponseDto extends EmployeeResponseEnvelopeDto {
  @ApiProperty({ type: [EmployeeResponseDto] })
  data!: EmployeeResponseDto[];
}

export class EmployeeSavedApiResponseDto extends EmployeeResponseEnvelopeDto {
  @ApiProperty({ type: EmployeeResponseDto })
  data!: EmployeeResponseDto;
}
