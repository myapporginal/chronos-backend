import { ApiProperty } from '@nestjs/swagger';
import { DocumentType } from '@modules/access-control/common/utils/enums';
import { Expose } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumberString,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { EducationLevel } from '../types/responsible-sst.types';

export class UpdateResponsibleDto {
  @ApiProperty({ example: 'Ana Torres' })
  @Expose({ name: 'full_name' })
  @IsString()
  @IsNotEmpty({ message: 'El nombre completo es obligatorio.' })
  @MaxLength(160)
  fullName!: string;

  @ApiProperty({ enum: DocumentType, example: DocumentType.CC })
  @Expose({ name: 'document_type' })
  @IsEnum(DocumentType, { message: 'El tipo de documento no es válido.' })
  documentType!: DocumentType;

  @ApiProperty({ example: '1030123456' })
  @Expose({ name: 'document_number' })
  @IsNumberString({}, { message: 'El documento debe contener solo números.' })
  @MinLength(5)
  @MaxLength(30)
  documentNumber!: string;

  @ApiProperty({ enum: EducationLevel })
  @Expose({ name: 'education_level' })
  @IsEnum(EducationLevel, { message: 'El nivel de formación no es válido.' })
  educationLevel!: EducationLevel;

  @ApiProperty({ example: 'SST-2048' })
  @Expose({ name: 'license_number' })
  @IsString()
  @IsNotEmpty({ message: 'El número de licencia es obligatorio.' })
  @MaxLength(80)
  licenseNumber!: string;

  @ApiProperty({ type: String, format: 'date', example: '2027-05-30' })
  @Expose({ name: 'license_expires_at' })
  @IsDateString({}, { message: 'La vigencia de la licencia no es válida.' })
  licenseExpiresAt!: string;

  @ApiProperty({ type: String, format: 'date', example: '2026-04-10' })
  @Expose({ name: 'course_50_hours_completed_at' })
  @IsDateString({}, { message: 'La fecha del curso no es válida.' })
  course50HoursCompletedAt!: string;

  @ApiProperty({ example: 18, minimum: 0, maximum: 600 })
  @Expose({ name: 'experience_months' })
  @IsInt({ message: 'La experiencia debe expresarse en meses enteros.' })
  @Min(0)
  @Max(600)
  experienceMonths!: number;

  @ApiProperty({ type: String, format: 'date', example: '2026-11-01' })
  @Expose({ name: 'designation_date' })
  @IsDateString({}, { message: 'La fecha de designación no es válida.' })
  designationDate!: string;
}
