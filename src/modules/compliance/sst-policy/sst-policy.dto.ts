import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  Equals,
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
  ValidateIf,
} from 'class-validator';
import {
  DisseminationAudience,
  DisseminationMethod,
  PolicyReviewOutcome,
  PolicySourceType,
} from './sst-policy.types';

export class SaveSstPolicyDraftDto {
  @ApiProperty({ enum: PolicySourceType })
  @Expose({ name: 'source_type' })
  @IsEnum(PolicySourceType, { message: 'Selecciona el origen de la política.' })
  sourceType!: PolicySourceType;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Escribe el título de la política.' })
  @MaxLength(180)
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf(
    (value: SaveSstPolicyDraftDto) =>
      value.sourceType === PolicySourceType.AUTHORED,
  )
  @IsString()
  @IsNotEmpty({ message: 'Escribe el contenido de la política.' })
  @MaxLength(15000)
  body?: string | null;

  @ApiProperty({ format: 'date' })
  @Expose({ name: 'effective_date' })
  @IsDateString({}, { message: 'Selecciona la fecha de la política.' })
  effectiveDate!: string;

  @ApiProperty()
  @Expose({ name: 'company_specific_confirmed' })
  @IsBoolean()
  companySpecificConfirmed!: boolean;

  @ApiProperty()
  @Expose({ name: 'scope_confirmed' })
  @IsBoolean()
  scopeConfirmed!: boolean;

  @ApiProperty()
  @Expose({ name: 'hazard_control_confirmed' })
  @IsBoolean()
  hazardControlConfirmed!: boolean;

  @ApiProperty()
  @Expose({ name: 'worker_protection_confirmed' })
  @IsBoolean()
  workerProtectionConfirmed!: boolean;

  @ApiProperty()
  @Expose({ name: 'legal_compliance_confirmed' })
  @IsBoolean()
  legalComplianceConfirmed!: boolean;
}

export class ConfirmPolicyPublicationDto {
  @ApiProperty({ example: true })
  @Equals(true, { message: 'Confirma la declaración antes de publicar.' })
  confirmed!: true;
}

export class CreatePolicyDisseminationDto {
  @ApiProperty({ enum: DisseminationAudience })
  @IsEnum(DisseminationAudience, {
    message: 'Selecciona la cobertura de la divulgación.',
  })
  audience!: DisseminationAudience;

  @ApiProperty({ enum: DisseminationMethod })
  @IsEnum(DisseminationMethod, {
    message: 'Selecciona el medio de divulgación.',
  })
  method!: DisseminationMethod;

  @ApiProperty({ format: 'date' })
  @Expose({ name: 'communicated_at' })
  @IsDateString({}, { message: 'Selecciona la fecha de divulgación.' })
  communicatedAt!: string;

  @ApiProperty()
  @Expose({ name: 'access_channel' })
  @IsString()
  @IsNotEmpty({ message: 'Indica dónde permanece accesible la política.' })
  @MaxLength(240)
  accessChannel!: string;

  @ApiProperty({ minimum: 0, maximum: 1000000 })
  @Expose({ name: 'employee_target' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  employeeTarget!: number;

  @ApiProperty({ minimum: 0, maximum: 1000000 })
  @Expose({ name: 'employee_reached' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  employeeReached!: number;

  @ApiProperty({ minimum: 0, maximum: 1000000 })
  @Expose({ name: 'contractor_target' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  contractorTarget!: number;

  @ApiProperty({ minimum: 0, maximum: 1000000 })
  @Expose({ name: 'contractor_reached' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  contractorReached!: number;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'copasst_period_id' })
  @IsOptional()
  @IsUUID('4', { message: 'El período COPASST no es válido.' })
  copasstPeriodId?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class ReviewSstPolicyDto {
  @ApiProperty({ format: 'date' })
  @Expose({ name: 'reviewed_at' })
  @IsDateString({}, { message: 'Selecciona la fecha de revisión.' })
  reviewedAt!: string;

  @ApiProperty({ enum: PolicyReviewOutcome })
  @IsEnum(PolicyReviewOutcome, {
    message: 'Selecciona el resultado de la revisión.',
  })
  outcome!: PolicyReviewOutcome;

  @ApiProperty({ example: true })
  @Expose({ name: 'access_confirmed' })
  @Equals(true, { message: 'Confirma que la política continúa accesible.' })
  accessConfirmed!: true;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
