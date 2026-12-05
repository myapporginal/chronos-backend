import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  InvestigationParticipantRole,
  InvestigationParticipantSource,
} from '../types/work-event.types';

export class InvestigationTeamParticipantDto {
  @ApiProperty({ enum: InvestigationParticipantRole })
  @IsEnum(InvestigationParticipantRole, {
    message: 'Selecciona un rol de investigación válido.',
  })
  role!: InvestigationParticipantRole;

  @ApiProperty({ enum: InvestigationParticipantSource })
  @IsEnum(InvestigationParticipantSource, {
    message: 'Selecciona un origen válido.',
  })
  source!: InvestigationParticipantSource;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'employee_id' })
  @ValidateIf(
    (value: InvestigationTeamParticipantDto) =>
      value.source === InvestigationParticipantSource.INTERNAL,
  )
  @IsUUID('4', { message: 'Selecciona una persona interna válida.' })
  employeeId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'full_name' })
  @ValidateIf(
    (value: InvestigationTeamParticipantDto) =>
      value.source === InvestigationParticipantSource.EXTERNAL,
  )
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la persona externa es obligatorio.' })
  @MaxLength(180)
  fullName!: string | null;

  @ApiProperty()
  @Expose({ name: 'role_title' })
  @IsString()
  @IsNotEmpty({ message: 'Describe el cargo o función de la persona.' })
  @MaxLength(180)
  roleTitle!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  organization!: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'license_number' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  licenseNumber!: string | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'license_issued_by' })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  licenseIssuedBy!: string | null;
}

export class UpsertInvestigationTeamDto {
  @ApiProperty({ type: [InvestigationTeamParticipantDto] })
  @IsArray()
  @ArrayMinSize(1, {
    message: 'Registra al menos una persona del equipo investigador.',
  })
  @ArrayMaxSize(20, {
    message: 'El equipo puede tener máximo 20 participantes.',
  })
  @ValidateNested({ each: true })
  @Type(() => InvestigationTeamParticipantDto)
  participants!: InvestigationTeamParticipantDto[];
}
