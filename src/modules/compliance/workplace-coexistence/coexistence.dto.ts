import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsBoolean,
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
  ValidateNested,
} from 'class-validator';
import {
  CoexistenceElectionMode,
  CoexistenceRepresentation,
  CoexistenceScopeType,
  CoexistenceSeatType,
} from './coexistence.types';

export class CreateCoexistencePeriodDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  name!: string;

  @ApiProperty({ enum: CoexistenceScopeType })
  @Expose({ name: 'scope_type' })
  @IsEnum(CoexistenceScopeType)
  scopeType!: CoexistenceScopeType;

  @ApiPropertyOptional()
  @Expose({ name: 'work_center_id' })
  @IsOptional()
  @IsUUID('4')
  workCenterId!: string | null;

  @ApiProperty({ enum: CoexistenceElectionMode })
  @Expose({ name: 'election_mode' })
  @IsEnum(CoexistenceElectionMode)
  electionMode!: CoexistenceElectionMode;

  @ApiProperty({ example: '2027-01-15' })
  @Expose({ name: 'term_starts_on' })
  @IsDateString({ strict: true })
  termStartsOn!: string;
}

export class OpenCoexistenceCallDto {
  @ApiProperty()
  @Expose({ name: 'call_opens_at' })
  @IsDateString()
  callOpensAt!: string;

  @ApiProperty()
  @Expose({ name: 'call_closes_at' })
  @IsDateString()
  callClosesAt!: string;

  @ApiPropertyOptional()
  @Expose({ name: 'voting_opens_at' })
  @IsOptional()
  @IsDateString()
  votingOpensAt!: string | null;

  @ApiPropertyOptional()
  @Expose({ name: 'voting_closes_at' })
  @IsOptional()
  @IsDateString()
  votingClosesAt!: string | null;

  @ApiPropertyOptional({ minimum: 1, maximum: 4 })
  @Expose({ name: 'manual_principal_seats' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(4)
  manualPrincipalSeats!: number | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 4 })
  @Expose({ name: 'manual_substitute_seats' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(4)
  manualSubstituteSeats!: number | null;

  @ApiPropertyOptional()
  @Expose({ name: 'manual_composition_acknowledged' })
  @IsOptional()
  @IsBoolean()
  manualCompositionAcknowledged!: boolean | null;
}

export class CoexistenceCandidateDto {
  @ApiProperty()
  @Expose({ name: 'employee_id' })
  @IsUUID('4')
  employeeId!: string;

  @ApiProperty({ description: 'Confirmación sin guardar el motivo sensible.' })
  @Expose({ name: 'eligibility_confirmed' })
  @Equals(true)
  eligibilityConfirmed!: true;
}

export class SaveCoexistenceCandidatesDto {
  @ApiProperty({ type: [CoexistenceCandidateDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CoexistenceCandidateDto)
  candidates!: CoexistenceCandidateDto[];
}

export class CastCoexistenceBallotDto {
  @ApiProperty({ type: [String] })
  @Expose({ name: 'candidate_ids' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  candidateIds!: string[];
}

export class ExternalCoexistenceResultDto extends CoexistenceCandidateDto {
  @ApiProperty()
  @Expose({ name: 'vote_count' })
  @IsInt()
  @Min(0)
  @Max(1000000)
  voteCount!: number;
}

export class RecordExternalCoexistenceResultsDto {
  @ApiProperty({ type: [ExternalCoexistenceResultDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ExternalCoexistenceResultDto)
  results!: ExternalCoexistenceResultDto[];
}

export class CoexistenceMemberDto {
  @ApiProperty()
  @Expose({ name: 'employee_id' })
  @IsUUID('4')
  employeeId!: string;

  @ApiProperty({ enum: CoexistenceRepresentation })
  @IsEnum(CoexistenceRepresentation)
  representation!: CoexistenceRepresentation;

  @ApiProperty({ enum: CoexistenceSeatType })
  @Expose({ name: 'seat_type' })
  @IsEnum(CoexistenceSeatType)
  seatType!: CoexistenceSeatType;

  @ApiProperty()
  @Expose({ name: 'seat_order' })
  @IsInt()
  @Min(1)
  @Max(4)
  seatOrder!: number;

  @ApiProperty({ description: 'Confirmación sin guardar el motivo sensible.' })
  @Expose({ name: 'eligibility_confirmed' })
  @Equals(true)
  eligibilityConfirmed!: true;
}

export class FormCoexistenceCommitteeDto {
  @ApiProperty({ type: [CoexistenceMemberDto] })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(16)
  @ValidateNested({ each: true })
  @Type(() => CoexistenceMemberDto)
  members!: CoexistenceMemberDto[];
}

export enum CoexistenceEvidenceContext {
  CALL = 'call',
  SCRUTINY = 'scrutiny',
  FORMATION = 'formation',
}
