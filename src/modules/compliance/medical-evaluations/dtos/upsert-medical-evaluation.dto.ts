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
  MedicalAptitude,
  MedicalEvaluationType,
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

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'provider_license' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  providerLicense?: string | null;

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
