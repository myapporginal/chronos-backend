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
  CopasstCommitmentStatus,
  CopasstElectionMode,
  CopasstMeetingType,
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

export class GenerateCopasstCalendarDto {
  @ApiProperty()
  @Expose({ name: 'first_meeting_at' })
  @IsDateString()
  firstMeetingAt!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  location!: string;
}

export class CreateCopasstMeetingDto {
  @ApiProperty({ enum: CopasstMeetingType })
  @IsEnum(CopasstMeetingType)
  type!: CopasstMeetingType;

  @ApiProperty()
  @Expose({ name: 'scheduled_at' })
  @IsDateString()
  scheduledAt!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  location!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason!: string | null;
}

export class CopasstMeetingAttendeeDto {
  @ApiProperty()
  @Expose({ name: 'member_id' })
  @IsUUID('4')
  memberId!: string;

  @ApiPropertyOptional()
  @Expose({ name: 'replaces_member_id' })
  @IsOptional()
  @IsUUID('4')
  replacesMemberId!: string | null;
}

export class RecordCopasstAttendanceDto {
  @ApiProperty({ type: [CopasstMeetingAttendeeDto] })
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => CopasstMeetingAttendeeDto)
  attendees!: CopasstMeetingAttendeeDto[];

  @ApiProperty()
  @Expose({ name: 'checked_at' })
  @IsDateString()
  checkedAt!: string;
}

export class SaveCopasstMinuteDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  agenda!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  discussion!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  decisions!: string;
}

export class CreateCopasstCommitmentDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description!: string;

  @ApiProperty()
  @Expose({ name: 'responsible_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  responsibleName!: string;

  @ApiProperty()
  @Expose({ name: 'due_on' })
  @IsDateString({ strict: true })
  dueOn!: string;
}

export class FollowUpCopasstCommitmentDto {
  @ApiProperty({ enum: CopasstCommitmentStatus })
  @IsEnum(CopasstCommitmentStatus)
  status!: CopasstCommitmentStatus;

  @ApiProperty()
  @Expose({ name: 'followed_on' })
  @IsDateString({ strict: true })
  followedOn!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  note!: string;
}

export class CreateCopasstTrainingDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  topic!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  provider!: string;

  @ApiProperty()
  @Expose({ name: 'completed_on' })
  @IsDateString({ strict: true })
  completedOn!: string;

  @ApiProperty()
  @Expose({ name: 'duration_minutes' })
  @IsInt()
  @Min(1)
  @Max(10080)
  durationMinutes!: number;

  @ApiProperty({ type: [String] })
  @Expose({ name: 'attendee_member_ids' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  attendeeMemberIds!: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes!: string | null;
}

export class CreateCopasstReportDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  title!: string;

  @ApiProperty()
  @Expose({ name: 'period_from' })
  @IsDateString({ strict: true })
  periodFrom!: string;

  @ApiProperty()
  @Expose({ name: 'period_to' })
  @IsDateString({ strict: true })
  periodTo!: string;

  @ApiProperty()
  @Expose({ name: 'issued_on' })
  @IsDateString({ strict: true })
  issuedOn!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  summary!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  recommendations!: string;
}
