import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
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
  ValidateNested,
} from 'class-validator';
import { PpeCategory, PpeReplacementReason } from './ppe.types';

export class UpsertPpeItemDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(80) code!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(180) name!: string;
  @ApiProperty({ enum: PpeCategory })
  @IsEnum(PpeCategory)
  category!: PpeCategory;
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  manufacturer?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  reference?: string | null;
  @ApiProperty()
  @Expose({ name: 'standard_reference' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  standardReference!: string;
  @ApiProperty()
  @Expose({ name: 'requires_size' })
  @IsBoolean()
  requiresSize!: boolean;
  @ApiProperty()
  @Expose({ name: 'requires_serial' })
  @IsBoolean()
  requiresSerial!: boolean;
  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: 3650 })
  @Expose({ name: 'manufacturer_interval_days' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  manufacturerIntervalDays?: number | null;
  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: 3650 })
  @Expose({ name: 'inspection_interval_days' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  inspectionIntervalDays?: number | null;
  @ApiProperty()
  @Expose({ name: 'replace_on_damage' })
  @IsBoolean()
  replaceOnDamage!: boolean;
  @ApiProperty()
  @Expose({ name: 'replace_on_loss' })
  @IsBoolean()
  replaceOnLoss!: boolean;
  @ApiProperty()
  @Expose({ name: 'replace_on_condition_change' })
  @IsBoolean()
  replaceOnConditionChange!: boolean;
  @ApiProperty() @Expose({ name: 'is_active' }) @IsBoolean() isActive!: boolean;
}

export class UpsertPpeMatrixEntryDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'position_id' })
  @IsUUID('4')
  positionId!: string;
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'risk_assessment_id' })
  @IsUUID('4')
  riskAssessmentId!: string;
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'ppe_item_id' })
  @IsUUID('4')
  ppeItemId!: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'training_id' })
  @IsOptional()
  @IsUUID('4')
  trainingId?: string | null;
  @ApiProperty({ minimum: 1, maximum: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  quantity!: number;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'size_guidance' })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  sizeGuidance?: string | null;
  @ApiProperty()
  @Expose({ name: 'usage_instructions' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  usageInstructions!: string;
  @ApiProperty() @Expose({ name: 'is_active' }) @IsBoolean() isActive!: boolean;
  @ApiPropertyOptional()
  @Expose({ name: 'change_reason' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  changeReason?: string;
}

export class PpeDeliveryLineDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'matrix_entry_id' })
  @IsUUID('4')
  matrixEntryId!: string;
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  size?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'serial_number' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  serialNumber?: string | null;
}

export class CreatePpeDeliveryDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'employee_id' })
  @IsUUID('4')
  employeeId!: string;
  @ApiProperty({ format: 'date' })
  @Expose({ name: 'delivered_on' })
  @IsDateString()
  deliveredOn!: string;
  @ApiProperty()
  @Expose({ name: 'delivered_by_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  deliveredByName!: string;
  @ApiProperty({ example: true })
  @Expose({ name: 'acceptance_confirmed' })
  @IsBoolean()
  @Equals(true)
  acceptanceConfirmed!: true;
  @ApiProperty({ type: [PpeDeliveryLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PpeDeliveryLineDto)
  items!: PpeDeliveryLineDto[];
}

export class CreatePpeReplacementDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'original_item_id' })
  @IsUUID('4')
  originalItemId!: string;
  @ApiProperty({ enum: PpeReplacementReason })
  @IsEnum(PpeReplacementReason)
  reason!: PpeReplacementReason;
  @ApiProperty({ format: 'date' })
  @Expose({ name: 'occurred_on' })
  @IsDateString()
  occurredOn!: string;
  @ApiProperty()
  @Expose({ name: 'delivered_by_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  deliveredByName!: string;
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  size?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'serial_number' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  serialNumber?: string | null;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  notes!: string;
  @ApiProperty({ example: true })
  @Expose({ name: 'acceptance_confirmed' })
  @IsBoolean()
  @Equals(true)
  acceptanceConfirmed!: true;
}
