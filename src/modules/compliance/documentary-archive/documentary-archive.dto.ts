import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  ArchiveCategory,
  RetentionTrigger,
} from './services/documentary-archive-policy';

export class ArchiveRetentionRuleDto {
  @ApiProperty({ enum: ArchiveCategory })
  @IsEnum(ArchiveCategory, {
    message: 'Selecciona una categoría documental válida.',
  })
  category!: ArchiveCategory;

  @ApiProperty({ minimum: 1, maximum: 100 })
  @Expose({ name: 'retention_years' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  retentionYears!: number;

  @ApiProperty({ enum: RetentionTrigger })
  @IsEnum(RetentionTrigger, {
    message: 'Selecciona un inicio de conteo válido.',
  })
  trigger!: RetentionTrigger;
}

export class SaveArchiveRetentionMatrixDto {
  @ApiProperty({ type: [ArchiveRetentionRuleDto] })
  @IsArray()
  @ArrayMinSize(8)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ArchiveRetentionRuleDto)
  rules!: ArchiveRetentionRuleDto[];

  @ApiPropertyOptional()
  @Expose({ name: 'change_reason' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  changeReason?: string;
}

export class ConfigureArchiveDocumentDto {
  @ApiProperty({ enum: ArchiveCategory })
  @IsEnum(ArchiveCategory, {
    message: 'Selecciona una categoría documental válida.',
  })
  category!: ArchiveCategory;

  @ApiProperty()
  @Expose({ name: 'custodian_name' })
  @IsString()
  @IsNotEmpty({ message: 'Indica quién custodia el documento.' })
  @MaxLength(180)
  custodianName!: string;

  @ApiProperty()
  @Expose({ name: 'storage_location' })
  @IsString()
  @IsNotEmpty({ message: 'Indica dónde está custodiado el documento.' })
  @MaxLength(240)
  storageLocation!: string;

  @ApiPropertyOptional({ format: 'date', nullable: true })
  @Expose({ name: 'retention_start_date' })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'La fecha de inicio de retención no es válida.' },
  )
  retentionStartDate?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, nullable: true })
  @Expose({ name: 'retention_years_override' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  retentionYearsOverride?: number;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'extension_reason' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  extensionReason?: string;
}
