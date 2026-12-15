import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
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
  EmergencyPlanComponentState,
  EmergencyPlanDisseminationMethod,
} from './emergency-plan.types';

export class EmergencyPlanCoverageDto {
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
}

export class EmergencyPlanComponentDto {
  @ApiProperty({ minimum: 1, maximum: 13 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(13)
  code!: number;
  @ApiProperty({ enum: EmergencyPlanComponentState })
  @IsEnum(EmergencyPlanComponentState)
  state!: EmergencyPlanComponentState;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'document_reference' })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  documentReference?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'support_reference' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  supportReference?: string | null;
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1200)
  notes?: string | null;
}

export class UpsertEmergencyPlanDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @ApiProperty({ format: 'date' })
  @Expose({ name: 'effective_from' })
  @IsDateString()
  effectiveFrom!: string;
  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'valid_until' })
  @IsOptional()
  @IsDateString()
  validUntil?: string | null;
  @ApiProperty({ type: [EmergencyPlanCoverageDto] })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => EmergencyPlanCoverageDto)
  coverage!: EmergencyPlanCoverageDto[];
  @ApiProperty({ type: [EmergencyPlanComponentDto] })
  @IsArray()
  @ArrayMaxSize(13)
  @ValidateNested({ each: true })
  @Type(() => EmergencyPlanComponentDto)
  components!: EmergencyPlanComponentDto[];
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  notes?: string | null;
}

export class DisseminationCoverageDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(120) key!: string;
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
  @ApiProperty({ minimum: 0 })
  @Expose({ name: 'employee_target' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  employeeTarget!: number;
  @ApiProperty({ minimum: 0 })
  @Expose({ name: 'contractor_target' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  contractorTarget!: number;
}

export class DisseminationAttendeeDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'employee_id' })
  @IsUUID('4')
  employeeId!: string;
  @ApiProperty()
  @Expose({ name: 'coverage_key' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  coverageKey!: string;
}

export class CreateEmergencyPlanDisseminationDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'plan_version_id' })
  @IsUUID('4')
  planVersionId!: string;
  @ApiProperty({ format: 'date' })
  @Expose({ name: 'occurred_on' })
  @IsDateString()
  occurredOn!: string;
  @ApiProperty({ enum: EmergencyPlanDisseminationMethod })
  @IsEnum(EmergencyPlanDisseminationMethod)
  method!: EmergencyPlanDisseminationMethod;
  @ApiProperty()
  @Expose({ name: 'responsible_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  responsibleName!: string;
  @ApiProperty()
  @Expose({ name: 'access_channel' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  accessChannel!: string;
  @ApiProperty({ type: [DisseminationCoverageDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => DisseminationCoverageDto)
  coverage!: DisseminationCoverageDto[];
  @ApiProperty({ type: [DisseminationAttendeeDto] })
  @IsArray()
  @ArrayMaxSize(2000)
  @ValidateNested({ each: true })
  @Type(() => DisseminationAttendeeDto)
  attendees!: DisseminationAttendeeDto[];
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  notes?: string | null;
}

export class CreateEmergencyPlanReviewDto {
  @ApiProperty({ format: 'date' })
  @Expose({ name: 'reviewed_on' })
  @IsDateString()
  reviewedOn!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) notes!: string;
}
