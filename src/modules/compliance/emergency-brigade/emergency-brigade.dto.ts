import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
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
  ValidateNested,
} from 'class-validator';
import {
  BrigadeCapability,
  BrigadeMemberStatus,
} from './emergency-brigade.types';

export class BrigadeCoverageRequirementDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'work_center_id' })
  @IsUUID('4')
  workCenterId!: string;
  @ApiProperty()
  @Expose({ name: 'shift_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  shiftName!: string;
  @ApiProperty({ example: '08:00' })
  @Expose({ name: 'starts_at' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startsAt!: string;
  @ApiProperty({ example: '17:00' })
  @Expose({ name: 'ends_at' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endsAt!: string;
  @ApiProperty({ enum: BrigadeCapability })
  @IsEnum(BrigadeCapability)
  capability!: BrigadeCapability;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'capability_label' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  capabilityLabel?: string | null;
  @ApiProperty({ minimum: 1, maximum: 50 })
  @Expose({ name: 'required_count' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  requiredCount!: number;
}

export class BrigadeMemberDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'employee_id' })
  @IsUUID('4')
  employeeId!: string;
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'work_center_id' })
  @IsUUID('4')
  workCenterId!: string;
  @ApiProperty()
  @Expose({ name: 'shift_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  shiftName!: string;
  @ApiProperty()
  @Expose({ name: 'role_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  roleName!: string;
  @ApiProperty({ enum: BrigadeCapability, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsEnum(BrigadeCapability, { each: true })
  capabilities!: BrigadeCapability[];
  @ApiProperty({ enum: BrigadeMemberStatus })
  @IsEnum(BrigadeMemberStatus)
  status!: BrigadeMemberStatus;
  @ApiProperty({ format: 'date' })
  @Expose({ name: 'effective_from' })
  @IsDateString()
  effectiveFrom!: string;
  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'effective_until' })
  @IsOptional()
  @IsDateString()
  effectiveUntil?: string | null;
  @ApiProperty()
  @Expose({ name: 'change_reason' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  changeReason!: string;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'support_reference' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  supportReference?: string | null;
}

export class UpsertEmergencyBrigadeDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'plan_version_id' })
  @IsUUID('4')
  planVersionId!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;
  @ApiProperty({ type: [BrigadeCoverageRequirementDto] })
  @Expose({ name: 'coverage_requirements' })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => BrigadeCoverageRequirementDto)
  coverageRequirements!: BrigadeCoverageRequirementDto[];
  @ApiProperty({ type: [BrigadeMemberDto] })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => BrigadeMemberDto)
  members!: BrigadeMemberDto[];
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  notes?: string | null;
}

export class BrigadeOperationalRequirementDto {
  @ApiProperty()
  @Expose({ name: 'requirement_key' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  requirementKey!: string;
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'training_id' })
  @IsUUID('4')
  trainingId!: string;
  @ApiProperty({ minimum: 1, maximum: 3650 })
  @Expose({ name: 'training_validity_days' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  trainingValidityDays!: number;
  @ApiProperty({ type: [String], format: 'uuid' })
  @Expose({ name: 'individual_ppe_item_ids' })
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  individualPpeItemIds!: string[];
  @ApiProperty({ type: [String], format: 'uuid' })
  @Expose({ name: 'collective_asset_ids' })
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  collectiveAssetIds!: string[];
}

export class UpsertBrigadeReadinessDto {
  @ApiProperty({ type: [BrigadeOperationalRequirementDto] })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => BrigadeOperationalRequirementDto)
  requirements!: BrigadeOperationalRequirementDto[];
}
