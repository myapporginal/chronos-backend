import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  InvestigationActionInterventionLevel,
  InvestigationCauseLevel,
  InvestigationCauseNature,
} from '../types/work-event.types';

export class InvestigationCauseDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'client_key' })
  @IsUUID('4')
  clientKey!: string;

  @ApiProperty({ enum: InvestigationCauseLevel })
  @IsEnum(InvestigationCauseLevel)
  level!: InvestigationCauseLevel;

  @ApiProperty({ enum: InvestigationCauseNature })
  @IsEnum(InvestigationCauseNature)
  nature!: InvestigationCauseNature;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Describe la causa identificada.' })
  @MaxLength(2000)
  description!: string;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'evidence_note' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  evidenceNote!: string | null;
}

export class InvestigationActionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Describe la medida de intervención.' })
  @MaxLength(2000)
  description!: string;

  @ApiProperty({ enum: InvestigationActionInterventionLevel })
  @Expose({ name: 'intervention_level' })
  @IsEnum(InvestigationActionInterventionLevel)
  interventionLevel!: InvestigationActionInterventionLevel;

  @ApiProperty()
  @Expose({ name: 'responsible_name' })
  @IsString()
  @IsNotEmpty({ message: 'Indica quién será responsable de la medida.' })
  @MaxLength(180)
  responsibleName!: string;

  @ApiProperty({ format: 'date' })
  @Expose({ name: 'due_on' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Indica una fecha objetivo válida.',
  })
  dueOn!: string;

  @ApiProperty({ type: [String], format: 'uuid' })
  @Expose({ name: 'cause_keys' })
  @IsArray()
  @ArrayMinSize(1, { message: 'Relaciona la medida con al menos una causa.' })
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  causeKeys!: string[];
}

export class UpsertInvestigationAnalysisDto {
  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'factual_narrative' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  factualNarrative!: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'analysis_method' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  analysisMethod!: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  conclusions!: string | null;

  @ApiProperty({ type: [InvestigationCauseDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => InvestigationCauseDto)
  causes!: InvestigationCauseDto[];

  @ApiProperty({ type: [InvestigationActionDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => InvestigationActionDto)
  actions!: InvestigationActionDto[];
}
