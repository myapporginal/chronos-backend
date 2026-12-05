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
  CoexistenceCommitmentStatus,
  CoexistenceElectionMode,
  CoexistenceMeetingType,
  CoexistenceMinuteCategory,
  CoexistenceRepresentation,
  CoexistenceReportCadence,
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
  REGULATION = 'regulation',
  TRAINING = 'training',
  MEETING = 'meeting',
  AGGREGATE_REPORT = 'aggregate_report',
}

export class ConfigureCoexistenceLeadershipDto {
  @ApiProperty()
  @Expose({ name: 'president_member_id' })
  @IsUUID('4')
  presidentMemberId!: string;

  @ApiProperty()
  @Expose({ name: 'secretary_member_id' })
  @IsUUID('4')
  secretaryMemberId!: string;

  @ApiProperty()
  @Expose({ name: 'regulation_adopted_on' })
  @IsDateString({ strict: true })
  regulationAdoptedOn!: string;
}

export class GenerateCoexistenceCalendarDto {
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

export class CreateCoexistenceMeetingDto {
  @ApiProperty({ enum: CoexistenceMeetingType })
  @IsEnum(CoexistenceMeetingType)
  type!: CoexistenceMeetingType;

  @ApiProperty()
  @Expose({ name: 'scheduled_at' })
  @IsDateString()
  scheduledAt!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  location!: string;

  @ApiProperty({
    description: 'Activación genérica sin identidad, relato ni motivo.',
  })
  @Expose({ name: 'confidential_activation' })
  @Equals(true)
  confidentialActivation!: true;
}

export class CoexistenceMeetingAttendeeDto {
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

export class RecordCoexistenceAttendanceDto {
  @ApiProperty({ type: [CoexistenceMeetingAttendeeDto] })
  @IsArray()
  @ArrayMaxSize(16)
  @ValidateNested({ each: true })
  @Type(() => CoexistenceMeetingAttendeeDto)
  attendees!: CoexistenceMeetingAttendeeDto[];

  @ApiProperty()
  @Expose({ name: 'checked_at' })
  @IsDateString()
  checkedAt!: string;
}

export class SaveCoexistenceMinuteDto {
  @ApiProperty({ enum: CoexistenceMinuteCategory, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsEnum(CoexistenceMinuteCategory, { each: true })
  categories!: CoexistenceMinuteCategory[];

  @ApiPropertyOptional()
  @Expose({ name: 'administrative_decisions' })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  administrativeDecisions!: string | null;

  @ApiPropertyOptional()
  @Expose({ name: 'institutional_recommendations' })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  institutionalRecommendations!: string | null;

  @ApiProperty({
    description: 'Confirma que el acta excluye casos, identidades y relatos.',
  })
  @Expose({ name: 'privacy_attested' })
  @Equals(true)
  privacyAttested!: true;
}

export class CreateCoexistenceCommitmentDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description!: string;

  @ApiProperty()
  @Expose({ name: 'responsible_area' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  responsibleArea!: string;

  @ApiProperty()
  @Expose({ name: 'due_on' })
  @IsDateString({ strict: true })
  dueOn!: string;
}

export class FollowUpCoexistenceCommitmentDto {
  @ApiProperty({ enum: CoexistenceCommitmentStatus })
  @IsEnum(CoexistenceCommitmentStatus)
  status!: CoexistenceCommitmentStatus;

  @ApiProperty()
  @Expose({ name: 'followed_on' })
  @IsDateString({ strict: true })
  followedOn!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  note!: string;
}

export class CreateCoexistenceTrainingDto {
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
  @ArrayMaxSize(16)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  attendeeMemberIds!: string[];
}

export class CreateCoexistenceAggregateReportDto {
  @ApiProperty({ enum: CoexistenceReportCadence })
  @IsEnum(CoexistenceReportCadence)
  cadence!: CoexistenceReportCadence;

  @ApiProperty()
  @IsInt()
  @Min(2025)
  @Max(2200)
  year!: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 4 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(4)
  quarter!: number | null;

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
  @Expose({ name: 'ordinary_meetings' })
  @IsInt()
  @Min(0)
  ordinaryMeetings!: number;

  @ApiProperty()
  @Expose({ name: 'extraordinary_meetings' })
  @IsInt()
  @Min(0)
  extraordinaryMeetings!: number;

  @ApiProperty()
  @Expose({ name: 'processes_received' })
  @IsInt()
  @Min(0)
  processesReceived!: number;

  @ApiProperty()
  @Expose({ name: 'processes_closed' })
  @IsInt()
  @Min(0)
  processesClosed!: number;

  @ApiProperty()
  @Expose({ name: 'processes_referred' })
  @IsInt()
  @Min(0)
  processesReferred!: number;

  @ApiProperty()
  @Expose({ name: 'processes_open_at_close' })
  @IsInt()
  @Min(0)
  processesOpenAtClose!: number;

  @ApiProperty()
  @Expose({ name: 'processes_over_65_days' })
  @IsInt()
  @Min(0)
  processesOver65Days!: number;

  @ApiProperty()
  @Expose({ name: 'institutional_recommendations' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  institutionalRecommendations!: string;

  @ApiProperty({
    description: 'Confirma que el informe contiene solo cifras agregadas.',
  })
  @Expose({ name: 'privacy_attested' })
  @Equals(true)
  privacyAttested!: true;
}
