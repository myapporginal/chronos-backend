import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  AccidentSeverity,
  ReportEvidenceType,
  WorkEventType,
} from '../types/work-event.types';

export class CreateWorkEventDto {
  @ApiProperty({ enum: WorkEventType })
  @IsEnum(WorkEventType, { message: 'Selecciona un tipo de evento válido.' })
  type!: WorkEventType;

  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'employee_id' })
  @IsUUID('4', { message: 'Selecciona una persona válida.' })
  employeeId!: string;

  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'work_center_id' })
  @IsUUID('4', { message: 'Selecciona una sede válida.' })
  workCenterId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'work_area_id' })
  @IsOptional()
  @IsUUID('4', { message: 'Selecciona un área válida.' })
  workAreaId!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'hazard_id' })
  @IsOptional()
  @IsUUID('4', { message: 'Selecciona un peligro válido.' })
  hazardId!: string | null;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @Expose({ name: 'occurred_on' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de ocurrencia no es válida.' })
  occurredOn!: string | null;

  @ApiPropertyOptional({ example: '09:30', nullable: true })
  @Expose({ name: 'occurred_time' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora debe tener formato HH:mm.',
  })
  occurredTime!: string | null;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @Expose({ name: 'diagnosis_received_on' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de recepción no es válida.' })
  diagnosisReceivedOn!: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'diagnosis_issuer' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  diagnosisIssuer!: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'diagnosis_reference' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  diagnosisReference!: string | null;

  @ApiPropertyOptional({ enum: AccidentSeverity, nullable: true })
  @Expose({ name: 'accident_severity' })
  @IsOptional()
  @IsEnum(AccidentSeverity, { message: 'Selecciona una severidad válida.' })
  accidentSeverity!: AccidentSeverity | null;

  @ApiProperty()
  @Expose({ name: 'factual_summary' })
  @IsString()
  @IsNotEmpty({ message: 'Describe los hechos del evento.' })
  @MaxLength(1000)
  factualSummary!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  mechanism!: string | null;
}

export class SubmitWorkEventReportDto {
  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'submitted_on' })
  @IsDateString({}, { message: 'La fecha de radicación no es válida.' })
  submittedOn!: string;

  @ApiProperty()
  @Expose({ name: 'filing_number' })
  @IsString()
  @IsNotEmpty({ message: 'El número de radicado es obligatorio.' })
  @MaxLength(120)
  filingNumber!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'El canal de radicación es obligatorio.' })
  @MaxLength(80)
  channel!: string;
}

export class UpsertOperatingScheduleDto {
  @ApiProperty({ example: 'America/Bogota' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  timezone!: string;

  @ApiProperty({ type: [Number], example: [1, 2, 3, 4, 5] })
  @Expose({ name: 'working_weekdays' })
  @IsArray()
  @ArrayMinSize(1, { message: 'Selecciona al menos un día operativo.' })
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  workingWeekdays!: number[];

  @ApiProperty({ example: '08:00' })
  @Expose({ name: 'starts_at' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora inicial debe tener formato HH:mm.',
  })
  startsAt!: string;

  @ApiProperty({ example: '17:00' })
  @Expose({ name: 'ends_at' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora final debe tener formato HH:mm.',
  })
  endsAt!: string;
}

export class UploadWorkEventReportEvidenceDto {
  @ApiProperty({ enum: ReportEvidenceType })
  @Expose({ name: 'evidence_type' })
  @IsEnum(ReportEvidenceType, {
    message: 'Selecciona un tipo de soporte válido.',
  })
  evidenceType!: ReportEvidenceType;
}
