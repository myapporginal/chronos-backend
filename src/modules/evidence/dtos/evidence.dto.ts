import { Expose, Type } from 'class-transformer';
import {
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateStandardEvidenceDto {
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year!: number;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @Matches(/^[a-z0-9][a-z0-9_-]*$/)
  classification!: string;
}

export class UpdateEvidenceVigencyDto {
  @IsOptional()
  @IsISO8601({ strict: true })
  @Expose({ name: 'valid_from' })
  validFrom?: string | null;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Expose({ name: 'valid_until' })
  validUntil?: string | null;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Expose({ name: 'review_due_on' })
  reviewDueOn?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Expose({ name: 'validity_source' })
  validitySource?: string | null;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  @Expose({ name: 'warning_days' })
  warningDays = 30;
}
