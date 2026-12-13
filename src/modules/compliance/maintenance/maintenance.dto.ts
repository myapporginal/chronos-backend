import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  MaintenanceAssetCategory,
  MaintenanceAssetCriticality,
  MaintenanceAssetStatus,
  MaintenanceCalendarUnit,
  MaintenanceSourceType,
  MaintenanceTriggerMode,
} from './maintenance.types';

export class UpsertMaintenanceAssetDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'work_center_id' })
  @IsUUID('4')
  workCenterId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'work_area_id' })
  @IsOptional()
  @IsUUID('4')
  workAreaId?: string | null;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(80) code!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(180) name!: string;
  @ApiProperty({ enum: MaintenanceAssetCategory })
  @IsEnum(MaintenanceAssetCategory)
  category!: MaintenanceAssetCategory;
  @ApiProperty({ enum: MaintenanceAssetCriticality })
  @IsEnum(MaintenanceAssetCriticality)
  criticality!: MaintenanceAssetCriticality;
  @ApiProperty({ enum: MaintenanceAssetStatus })
  @IsEnum(MaintenanceAssetStatus)
  status!: MaintenanceAssetStatus;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  manufacturer?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  model?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'serial_number' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  serialNumber?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'meter_unit' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  meterUnit?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'current_meter' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  currentMeter?: number | null;
  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'meter_updated_on' })
  @IsOptional()
  @IsDateString()
  meterUpdatedOn?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class UpsertMaintenancePlanDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'asset_id' })
  @IsUUID('4')
  assetId!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(180) name!: string;
  @ApiProperty()
  @Expose({ name: 'responsible_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  responsibleName!: string;
  @ApiProperty({ enum: MaintenanceSourceType })
  @Expose({ name: 'source_type' })
  @IsEnum(MaintenanceSourceType)
  sourceType!: MaintenanceSourceType;
  @ApiProperty()
  @Expose({ name: 'source_reference' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  sourceReference!: string;
  @ApiProperty({ enum: MaintenanceTriggerMode })
  @Expose({ name: 'trigger_mode' })
  @IsEnum(MaintenanceTriggerMode)
  triggerMode!: MaintenanceTriggerMode;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'calendar_interval_value' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  calendarIntervalValue?: number | null;
  @ApiPropertyOptional({ enum: MaintenanceCalendarUnit, nullable: true })
  @Expose({ name: 'calendar_interval_unit' })
  @IsOptional()
  @IsEnum(MaintenanceCalendarUnit)
  calendarIntervalUnit?: MaintenanceCalendarUnit | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'meter_interval' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  meterInterval?: number | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'meter_unit' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  meterUnit?: string | null;
  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'next_due_on' })
  @IsOptional()
  @IsDateString()
  nextDueOn?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'next_due_meter' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  nextDueMeter?: number | null;
  @ApiProperty() @Expose({ name: 'is_active' }) @IsBoolean() isActive!: boolean;
  @ApiPropertyOptional()
  @Expose({ name: 'change_reason' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  changeReason?: string;
}

export class RescheduleMaintenancePlanDto {
  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'next_due_on' })
  @IsOptional()
  @IsDateString()
  nextDueOn?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'next_due_meter' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  nextDueMeter?: number | null;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class CreateMaintenanceExecutionDto {
  @ApiProperty({ format: 'date' })
  @Expose({ name: 'performed_on' })
  @IsDateString()
  performedOn!: string;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'meter_reading' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  meterReading?: number | null;
  @ApiProperty()
  @Expose({ name: 'provider_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  providerName!: string;
  @ApiProperty()
  @Expose({ name: 'report_reference' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  reportReference!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(4000) result!: string;
  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'next_due_on' })
  @IsOptional()
  @IsDateString()
  nextDueOn?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'next_due_meter' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  nextDueMeter?: number | null;
}
