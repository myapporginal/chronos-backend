import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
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
  ValidateNested,
} from 'class-validator';
import {
  CopasstElectionMode,
  CopasstRepresentation,
  CopasstScopeType,
  CopasstSeatType,
} from './copasst.types';

export class CreateCopasstPeriodDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  name!: string;

  @ApiProperty({ enum: CopasstScopeType })
  @Expose({ name: 'scope_type' })
  @IsEnum(CopasstScopeType)
  scopeType!: CopasstScopeType;

  @ApiPropertyOptional({ type: [String] })
  @Expose({ name: 'work_center_ids' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  workCenterIds: string[] = [];

  @ApiProperty({ enum: CopasstElectionMode })
  @Expose({ name: 'election_mode' })
  @IsEnum(CopasstElectionMode)
  electionMode!: CopasstElectionMode;

  @ApiProperty({ example: '2027-01-15' })
  @Expose({ name: 'term_starts_on' })
  @IsDateString({ strict: true })
  termStartsOn!: string;
}

export class OpenCopasstCallDto {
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
}

export class SaveCopasstCandidatesDto {
  @ApiProperty({ type: [String] })
  @Expose({ name: 'employee_ids' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  employeeIds!: string[];
}

export class CastCopasstBallotDto {
  @ApiProperty({ type: [String] })
  @Expose({ name: 'candidate_ids' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  candidateIds!: string[];
}

export class ExternalCopasstResultDto {
  @ApiProperty()
  @Expose({ name: 'employee_id' })
  @IsUUID()
  employeeId!: string;

  @ApiProperty()
  @Expose({ name: 'vote_count' })
  @IsInt()
  @Min(0)
  @Max(1000000)
  voteCount!: number;
}

export class RecordExternalCopasstResultsDto {
  @ApiProperty({ type: [ExternalCopasstResultDto] })
  @ValidateNested({ each: true })
  @Type(() => ExternalCopasstResultDto)
  @ArrayMinSize(1)
  results!: ExternalCopasstResultDto[];
}

export class CopasstMemberDto {
  @ApiProperty()
  @Expose({ name: 'employee_id' })
  @IsUUID()
  employeeId!: string;

  @ApiProperty({ enum: CopasstRepresentation })
  @IsEnum(CopasstRepresentation)
  representation!: CopasstRepresentation;

  @ApiProperty({ enum: CopasstSeatType })
  @Expose({ name: 'seat_type' })
  @IsEnum(CopasstSeatType)
  seatType!: CopasstSeatType;

  @ApiProperty()
  @Expose({ name: 'seat_order' })
  @IsInt()
  @Min(1)
  @Max(4)
  seatOrder!: number;
}

export class FormCopasstDto {
  @ApiProperty({ type: [CopasstMemberDto] })
  @ValidateNested({ each: true })
  @Type(() => CopasstMemberDto)
  @ArrayMinSize(4)
  members!: CopasstMemberDto[];
}

export enum CopasstEvidenceContext {
  CALL = 'call',
  SCRUTINY = 'scrutiny',
  FORMATION = 'formation',
}
