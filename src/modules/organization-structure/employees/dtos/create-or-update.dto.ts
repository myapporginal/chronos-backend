import { DocumentType } from '@modules/access-control/common/utils/enums';
import { Expose } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WorkerType } from '../employee-affiliation';
import { EmployeeEducationLevel, ReportedSex } from '../employee-demographics';

export class CreateOrUpdateEmployeeDto {
  @ApiProperty({ format: 'uuid' })
  @IsNotEmpty({ message: 'El centro de trabajo es obligatorio' })
  @Expose({ name: 'work_center_id' })
  @IsUUID('4', { message: 'El ID del centro de trabajo no es válido' })
  workCenterId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @Expose({ name: 'position_id' })
  @IsUUID('4', { message: 'El ID del puesto no es válido' })
  positionId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID('4', { message: 'El ID del usuario no es válido' })
  @Expose({ name: 'user_id' })
  userId?: string | null;

  @ApiProperty({ example: 'María' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @Expose({ name: 'first_name' })
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' })
  firstName!: string;

  @ApiProperty({ example: 'Pérez' })
  @IsNotEmpty({ message: 'El apellido es obligatorio' })
  @Expose({ name: 'last_name' })
  @IsString({ message: 'El apellido debe ser una cadena de texto' })
  @MinLength(3, { message: 'El apellido debe tener al menos 3 caracteres' })
  lastName!: string;

  @ApiProperty({ enum: DocumentType, example: DocumentType.CC })
  @IsNotEmpty({ message: 'El tipo de documento es obligatorio' })
  @Expose({ name: 'document_type' })
  @IsEnum(DocumentType)
  documentType!: DocumentType;

  @ApiProperty({ example: '1030123456' })
  @IsNotEmpty({ message: 'El número de documento es obligatorio' })
  @Expose({ name: 'document_number' })
  @IsString({ message: 'El número de documento debe ser una cadena de texto' })
  @MinLength(7, {
    message: 'El número de documento debe tener al menos 7 caracteres',
  })
  @IsNumberString({}, { message: 'El número de documento debe ser un número' })
  documentNumber!: string;

  @ApiProperty({ enum: WorkerType, example: WorkerType.EMPLOYEE })
  @Expose({ name: 'worker_type' })
  @IsEnum(WorkerType, {
    message: 'El tipo de vinculación debe ser employee o contractor',
  })
  workerType!: WorkerType;

  @ApiPropertyOptional({ example: 'maria@empresa.com', nullable: true })
  @IsOptional()
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @MaxLength(255)
  email?: string | null;

  @ApiPropertyOptional({ example: '3001234567', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @ApiProperty({ type: String, format: 'date', example: '2026-01-15' })
  @IsNotEmpty({ message: 'La fecha de ingreso es obligatoria' })
  @Expose({ name: 'entry_date' })
  @IsDateString(
    {},
    {
      message:
        'La fecha de ingreso debe ser una fecha válida, formato YYYY-MM-DD',
    },
  )
  entryDate!: string;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @IsOptional()
  @Expose({ name: 'exit_date' })
  @IsDateString(
    {},
    {
      message:
        'La fecha de salida debe ser una fecha válida, formato YYYY-MM-DD',
    },
  )
  exitDate?: string | null;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @IsOptional()
  @Expose({ name: 'birth_date' })
  @IsDateString({}, { message: 'La fecha de nacimiento debe ser válida' })
  birthDate?: string | null;

  @ApiPropertyOptional({ enum: ReportedSex, nullable: true })
  @IsOptional()
  @Expose({ name: 'reported_sex' })
  @IsEnum(ReportedSex, { message: 'El sexo reportado no es válido' })
  reportedSex?: ReportedSex | null;

  @ApiPropertyOptional({ enum: EmployeeEducationLevel, nullable: true })
  @IsOptional()
  @Expose({ name: 'education_level' })
  @IsEnum(EmployeeEducationLevel, { message: 'La escolaridad no es válida' })
  educationLevel?: EmployeeEducationLevel | null;

  @ApiPropertyOptional({ example: 'SURA', nullable: true })
  @IsOptional()
  @Expose({ name: 'eps_name' })
  @IsString()
  @MaxLength(120)
  epsName?: string | null;

  @ApiPropertyOptional({ example: 'Protección', nullable: true })
  @IsOptional()
  @Expose({ name: 'afp_name' })
  @IsString()
  @MaxLength(120)
  afpName?: string | null;

  @ApiPropertyOptional({ example: 'SURA', nullable: true })
  @IsOptional()
  @Expose({ name: 'arl_name' })
  @IsString()
  @MaxLength(120)
  arlName?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    nullable: true,
    description: 'Fecha en que la empresa revisó los datos de afiliación',
  })
  @IsOptional()
  @Expose({ name: 'affiliation_checked_at' })
  @IsDateString({}, { message: 'La fecha de revisión debe ser válida' })
  affiliationCheckedAt?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean({ message: 'El estado debe ser un booleano' })
  @Expose({ name: 'is_active' })
  isActive?: boolean;
}
