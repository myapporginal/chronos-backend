import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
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
}
