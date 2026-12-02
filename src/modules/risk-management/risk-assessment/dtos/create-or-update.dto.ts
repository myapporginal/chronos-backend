import { PaginationQueryDto } from '@common/dtos';
import {
  InterventionLevel,
  RiskStatus,
} from '@modules/risk-management/common/utils/enums';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateOrUpdateRiskAssessmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  work_center_id!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  work_area_id?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  position_id?: string | null;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  hazard_id!: string;

  @ApiProperty({ example: 'Producción' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  process_name!: string;

  @ApiProperty({ example: 'Operación de la máquina troqueladora' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  activity!: string;

  @ApiProperty({ default: true })
  @IsBoolean()
  is_routine!: boolean;

  @ApiProperty({ minimum: 1, maximum: 100000 })
  @IsInt()
  @Min(1)
  @Max(100000)
  workers_exposed!: number;

  @ApiPropertyOptional({ nullable: true, maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  existing_controls?: string | null;

  @ApiProperty({ enum: [0, 2, 6, 10] })
  @IsIn([0, 2, 6, 10])
  nd!: number;

  @ApiProperty({ enum: [1, 2, 3, 4] })
  @IsIn([1, 2, 3, 4])
  ne!: number;

  @ApiProperty({ enum: [10, 25, 60, 100] })
  @IsIn([10, 25, 60, 100])
  nc!: number;

  @ApiPropertyOptional({ enum: RiskStatus, default: RiskStatus.IDENTIFIED })
  @IsOptional()
  @IsEnum(RiskStatus)
  status?: RiskStatus;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @IsOptional()
  @IsDateString()
  last_review_date?: string | null;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @IsOptional()
  @IsDateString()
  next_review_date?: string | null;
}

export class RiskAssessmentQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Busca por proceso, actividad o peligro',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  search?: string;

  @ApiPropertyOptional({ enum: InterventionLevel })
  @IsOptional()
  @IsEnum(InterventionLevel)
  intervention_level?: InterventionLevel;

  @ApiPropertyOptional({ enum: RiskStatus })
  @IsOptional()
  @IsEnum(RiskStatus)
  status?: RiskStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  work_center_id?: string;
}
