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
  MedicalActionType,
  MedicalRecommendationType,
  MedicalReferralType,
  MedicalRestrictionStatus,
} from './medical-restriction.types';

export class UpsertMedicalRestrictionDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'evaluation_id' })
  @IsUUID('4', { message: 'Selecciona un concepto médico válido.' })
  evaluationId!: string;

  @ApiProperty({ enum: MedicalRecommendationType })
  @Expose({ name: 'recommendation_type' })
  @IsEnum(MedicalRecommendationType)
  recommendationType!: MedicalRecommendationType;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'valid_until' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de vigencia no es válida.' })
  validUntil?: string | null;

  @ApiProperty()
  @Expose({ name: 'operational_instruction' })
  @IsString()
  @IsNotEmpty({
    message: 'Escribe la instrucción mínima para el responsable operativo.',
  })
  @MaxLength(2000)
  operationalInstruction!: string;
}

export class UpdateMedicalRestrictionActionDto {
  @ApiProperty({ enum: MedicalActionType })
  @Expose({ name: 'action_type' })
  @IsEnum(MedicalActionType)
  actionType!: MedicalActionType;

  @ApiProperty({ enum: MedicalRestrictionStatus })
  @IsEnum(MedicalRestrictionStatus)
  status!: MedicalRestrictionStatus;

  @ApiProperty()
  @Expose({ name: 'responsible_name' })
  @IsString()
  @IsNotEmpty({ message: 'El responsable es obligatorio.' })
  @MaxLength(180)
  responsibleName!: string;

  @ApiProperty({ format: 'date' })
  @Expose({ name: 'due_on' })
  @IsDateString({}, { message: 'La fecha límite no es válida.' })
  dueOn!: string;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'implemented_on' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de implementación no es válida.' })
  implementedOn?: string | null;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'follow_up_on' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de seguimiento no es válida.' })
  followUpOn?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  result?: string | null;

  @ApiProperty({ enum: MedicalReferralType })
  @Expose({ name: 'referral_type' })
  @IsEnum(MedicalReferralType)
  referralType!: MedicalReferralType;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'referral_filed_on' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de remisión no es válida.' })
  referralFiledOn?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'referral_reference' })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  referralReference?: string | null;
}
