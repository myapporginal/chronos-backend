import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ControlHierarchyLevel, ControlStatus } from '../../common/utils/enums';

export class UpsertControlMeasureDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'risk_assessment_id' })
  @IsUUID('4', { message: 'El riesgo seleccionado no es válido.' })
  riskAssessmentId!: string;

  @ApiProperty({ enum: ControlHierarchyLevel })
  @Expose({ name: 'hierarchy_level' })
  @IsEnum(ControlHierarchyLevel, {
    message: 'Selecciona un nivel de la jerarquía.',
  })
  hierarchyLevel!: ControlHierarchyLevel;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty({ message: 'Describe la medida que se ejecutará.' })
  @MaxLength(1000)
  description!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'responsible_employee_id' })
  @IsOptional()
  @IsUUID('4', { message: 'La persona responsable no es válida.' })
  responsibleEmployeeId?: string;

  @ApiPropertyOptional({ maxLength: 180, nullable: true })
  @Expose({ name: 'responsible_name' })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  responsibleName?: string;

  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'due_date' })
  @IsDateString({}, { message: 'La fecha límite no es válida.' })
  dueDate!: string;

  @ApiProperty({ enum: ControlStatus })
  @IsEnum(ControlStatus, { message: 'El estado no es válido.' })
  status!: ControlStatus;
}

export class CompleteControlMeasureDto {
  @ApiPropertyOptional({ type: String, format: 'date' })
  @Expose({ name: 'completion_date' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de ejecución no es válida.' })
  completionDate?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 5, nullable: true })
  @Expose({ name: 'effectiveness_rating' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  effectivenessRating?: number;
}
