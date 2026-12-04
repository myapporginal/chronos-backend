import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  StandardPreparationStatus,
  StandardSelfAssessmentStatus,
} from '../types/compliance-cycle.types';

export class UpdateStandardAssessmentDto {
  @ApiProperty({ enum: StandardPreparationStatus })
  @Expose({ name: 'preparation_status' })
  @IsEnum(StandardPreparationStatus, {
    message: 'El estado de preparación no es válido.',
  })
  preparationStatus!: StandardPreparationStatus;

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
}
