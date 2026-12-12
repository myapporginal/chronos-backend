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
import {
  OccupationalMedicineActivityStatus,
  OccupationalMedicineActivityType,
  OccupationalMedicineSourceType,
} from './occupational-medicine.types';

export class UpsertOccupationalMedicineActivityDto {
  @ApiProperty({ enum: OccupationalMedicineActivityType })
  @Expose({ name: 'activity_type' })
  @IsEnum(OccupationalMedicineActivityType)
  activityType!: OccupationalMedicineActivityType;

  @ApiProperty({ enum: OccupationalMedicineSourceType })
  @Expose({ name: 'source_type' })
  @IsEnum(OccupationalMedicineSourceType)
  sourceType!: OccupationalMedicineSourceType;

  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'source_id' })
  @IsUUID('4', { message: 'Selecciona una prioridad o un riesgo válido.' })
  sourceId!: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(180) title!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  population!: string;

  @ApiProperty()
  @Expose({ name: 'responsible_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  responsibleName!: string;

  @ApiProperty({ format: 'date' })
  @Expose({ name: 'planned_on' })
  @IsDateString({}, { message: 'La fecha programada no es válida.' })
  plannedOn!: string;

  @ApiProperty({ enum: OccupationalMedicineActivityStatus })
  @IsEnum(OccupationalMedicineActivityStatus)
  status!: OccupationalMedicineActivityStatus;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'executed_on' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de ejecución no es válida.' })
  executedOn?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  result?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'annual_plan_activity_id' })
  @IsOptional()
  @IsUUID('4')
  annualPlanActivityId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'training_id' })
  @IsOptional()
  @IsUUID('4')
  trainingId?: string | null;
}
