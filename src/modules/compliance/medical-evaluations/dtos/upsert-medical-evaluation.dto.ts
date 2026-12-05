import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsInt,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import {
  MedicalAptitude,
  MedicalEvaluationType,
  MedicalProviderQualification,
} from '../types/medical-evaluation.types';

export class UpsertMedicalEvaluationDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'employee_id' })
  @IsUUID('4', { message: 'El trabajador no es válido.' })
  employeeId!: string;

  @ApiProperty({ enum: MedicalEvaluationType })
  @IsEnum(MedicalEvaluationType, {
    message: 'El tipo de evaluación no es válido.',
  })
  type!: MedicalEvaluationType;

  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'evaluation_date' })
  @IsDateString({}, { message: 'La fecha de evaluación no es válida.' })
  evaluationDate!: string;

  @ApiProperty({
    description: 'Nombre del médico o de la IPS que emitió el concepto.',
  })
  @Expose({ name: 'provider_name' })
  @IsString()
  @IsNotEmpty({ message: 'El médico o IPS es obligatorio.' })
  @MaxLength(180)
  providerName!: string;

  @ApiProperty()
  @Expose({ name: 'provider_license' })
  @IsString()
  @IsNotEmpty({ message: 'La licencia del médico evaluador es obligatoria.' })
  @MaxLength(80)
  providerLicense!: string;

  @ApiProperty({ enum: MedicalProviderQualification })
  @Expose({ name: 'provider_qualification' })
  @IsEnum(MedicalProviderQualification, {
    message: 'El perfil del médico evaluador no es válido.',
  })
  providerQualification!: MedicalProviderQualification;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'provider_department' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  providerDepartment?: string | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 600, nullable: true })
  @Expose({ name: 'provider_experience_months' })
  @IsOptional()
  @IsInt({ message: 'La experiencia debe expresarse en meses enteros.' })
  @Min(0)
  @Max(600)
  providerExperienceMonths?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'provider_health_authority_registration' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  providerHealthAuthorityRegistration?: string | null;

  @ApiProperty({ enum: MedicalAptitude })
  @IsEnum(MedicalAptitude, { message: 'El concepto de aptitud no es válido.' })
  aptitude!: MedicalAptitude;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  recommendations?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  restrictions?: string | null;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @Expose({ name: 'next_evaluation_date' })
  @IsOptional()
  @IsDateString({}, { message: 'La próxima fecha no es válida.' })
  nextEvaluationDate?: string | null;
}
