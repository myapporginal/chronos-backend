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
import { PlanActivityStatus } from '../types/annual-plan.types';

export class UpsertAnnualPlanDto {
  @ApiProperty({
    example: 'Planificar y ejecutar las actividades del SG-SST durante 2026.',
  })
  @Expose({ name: 'general_objective' })
  @IsString()
  @IsNotEmpty({ message: 'El objetivo general es obligatorio.' })
  @MaxLength(1000)
  generalObjective!: string;

  @ApiProperty({
    example: 'Ejecutar las actividades programadas y conservar sus evidencias.',
  })
  @Expose({ name: 'general_goal' })
  @IsString()
  @IsNotEmpty({ message: 'La meta general es obligatoria.' })
  @MaxLength(1000)
  generalGoal!: string;
}

export class UpsertPlanActivityDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(180) title!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(1000) objective!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(1000) goal!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'responsible_employee_id' })
  @IsOptional()
  @IsUUID('4', { message: 'La persona responsable no es válida.' })
  responsibleEmployeeId?: string;

  @ApiProperty()
  @Expose({ name: 'responsible_name' })
  @IsString()
  @IsNotEmpty({ message: 'El responsable es obligatorio.' })
  @MaxLength(180)
  responsibleName!: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(1000) resources!: string;

  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'start_date' })
  @IsDateString({}, { message: 'La fecha inicial no es válida.' })
  startDate!: string;

  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'due_date' })
  @IsDateString({}, { message: 'La fecha límite no es válida.' })
  dueDate!: string;

  @ApiProperty({ enum: PlanActivityStatus })
  @IsEnum(PlanActivityStatus, { message: 'El estado no es válido.' })
  status!: PlanActivityStatus;
}

export class IncorporateSuggestionDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'responsible_employee_id' })
  @IsOptional()
  @IsUUID('4')
  responsibleEmployeeId?: string;

  @ApiPropertyOptional()
  @Expose({ name: 'responsible_name' })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  responsibleName?: string;
}

export class UpsertStandardImprovementDto {
  @ApiProperty({ example: 'Aprobar y divulgar la política de SST' })
  @IsString()
  @IsNotEmpty({ message: 'Describe la acción de mejora.' })
  @MaxLength(180)
  title!: string;

  @ApiProperty({ example: 'Política firmada y comunicada a todas las sedes.' })
  @IsString()
  @IsNotEmpty({ message: 'Define la meta de la mejora.' })
  @MaxLength(1000)
  goal!: string;

  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'responsible_employee_id' })
  @IsUUID('4', { message: 'Selecciona una persona responsable válida.' })
  responsibleEmployeeId!: string;

  @ApiProperty({ example: 'Tiempo de gerencia y canales internos.' })
  @IsString()
  @IsNotEmpty({ message: 'Indica los recursos necesarios.' })
  @MaxLength(1000)
  resources!: string;

  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'start_date' })
  @IsDateString({}, { message: 'La fecha inicial no es válida.' })
  startDate!: string;

  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'due_date' })
  @IsDateString({}, { message: 'La fecha límite no es válida.' })
  dueDate!: string;
}
