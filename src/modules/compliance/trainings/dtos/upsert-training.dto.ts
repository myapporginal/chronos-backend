import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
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
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TrainingModality } from '../types/training.types';

export class UpsertTrainingDto {
  @ApiProperty({ example: 'Manejo seguro de sustancias químicas' })
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la capacitación es obligatorio.' })
  @MaxLength(180)
  title!: string;

  @ApiProperty({
    example: 'Reconocer peligros y aplicar los controles definidos.',
  })
  @IsString()
  @IsNotEmpty({ message: 'El objetivo de la capacitación es obligatorio.' })
  @MaxLength(1000)
  objective!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  @Expose({ name: 'scheduled_at' })
  @IsDateString({}, { message: 'La fecha y hora programadas no son válidas.' })
  scheduledAt!: string;

  @ApiProperty({ example: 60, minimum: 15, maximum: 480 })
  @Expose({ name: 'duration_minutes' })
  @IsInt({ message: 'La duración debe expresarse en minutos enteros.' })
  @Min(15)
  @Max(480)
  durationMinutes!: number;

  @ApiProperty({ enum: TrainingModality })
  @IsEnum(TrainingModality, { message: 'La modalidad no es válida.' })
  modality!: TrainingModality;

  @ApiPropertyOptional({ example: 'Sala de reuniones / Meet' })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  location?: string;

  @ApiProperty({ example: 'Laura Gómez — responsable SST' })
  @IsString()
  @IsNotEmpty({ message: 'El facilitador es obligatorio.' })
  @MaxLength(180)
  facilitator!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 500, format: 'uuid' })
  @Expose({ name: 'participant_ids' })
  @IsArray()
  @ArrayMinSize(1, { message: 'Selecciona al menos una persona.' })
  @ArrayMaxSize(500)
  @ArrayUnique()
  @IsUUID('4', { each: true, message: 'Hay un participante no válido.' })
  participantIds!: string[];

  @ApiProperty({ type: [String], maxItems: 100, format: 'uuid' })
  @Expose({ name: 'risk_assessment_ids' })
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('4', { each: true, message: 'Hay un riesgo no válido.' })
  riskAssessmentIds!: string[];
}
