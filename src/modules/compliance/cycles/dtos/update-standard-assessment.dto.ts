import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { StandardSelfAssessmentStatus } from '../types/compliance-cycle.types';

export class UpdateStandardAssessmentDto {
  @ApiProperty({ enum: StandardSelfAssessmentStatus })
  @Expose({ name: 'self_assessment_status' })
  @IsEnum(StandardSelfAssessmentStatus, {
    message: 'La autoevaluación no es válida.',
  })
  selfAssessmentStatus!: StandardSelfAssessmentStatus;

  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  observation?: string | null;

  @ApiProperty({ type: [String], format: 'uuid', maxItems: 50 })
  @Expose({ name: 'evidence_version_ids' })
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  evidenceVersionIds: string[] = [];
}
