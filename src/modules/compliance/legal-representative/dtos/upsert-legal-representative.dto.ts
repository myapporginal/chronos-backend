import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpsertLegalRepresentativeDto {
  @ApiProperty({ example: 'Laura' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  first_name!: string;

  @ApiProperty({ example: 'Gómez' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  last_name!: string;

  @ApiProperty({ example: 'laura@empresa.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ enum: ['CC', 'CE', 'PA'], example: 'CC' })
  @IsIn(['CC', 'CE', 'PA'])
  document_type!: string;

  @ApiProperty({ example: '1098765432' })
  @Transform(trim)
  @Matches(/^[A-Za-z0-9-]{5,30}$/)
  document_number!: string;

  @ApiProperty({ example: 'Representante legal' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  job_title!: string;
}
