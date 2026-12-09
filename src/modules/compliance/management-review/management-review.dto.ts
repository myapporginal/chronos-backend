import { Expose, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  ManagementReviewDecisionType,
  ManagementReviewTopicStatus,
} from './management-review.types';

export class ManagementReviewParticipantDto {
  @IsString() @IsNotEmpty() @MaxLength(180) name!: string;
  @IsString() @IsNotEmpty() @MaxLength(180) role!: string;
}

export class SaveManagementReviewSetupDto {
  @Expose({ name: 'review_date' })
  @IsDateString({}, { message: 'La fecha de revisión no es válida.' })
  reviewDate!: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Registra al menos una persona participante.' })
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ManagementReviewParticipantDto)
  participants!: ManagementReviewParticipantDto[];
}

export class SaveManagementReviewTopicDto {
  @IsEnum(ManagementReviewTopicStatus, {
    message: 'El estado del tema no es válido.',
  })
  status!: ManagementReviewTopicStatus;

  @IsString()
  @MinLength(10, {
    message: 'Escribe una conclusión más clara para este tema.',
  })
  @MaxLength(4000)
  conclusion!: string;

  @Expose({ name: 'source_references' })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  sourceReferences!: string[];
}

export class SaveManagementReviewDecisionDto {
  @IsEnum(ManagementReviewDecisionType, {
    message: 'El tipo de decisión no es válido.',
  })
  type!: ManagementReviewDecisionType;
  @IsString() @IsNotEmpty() @MaxLength(180) title!: string;
  @IsString() @IsNotEmpty() @MaxLength(4000) description!: string;
  @Expose({ name: 'responsible_name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  responsibleName!: string;
  @Expose({ name: 'target_date' })
  @IsDateString({}, { message: 'La fecha objetivo no es válida.' })
  targetDate!: string;
  @IsString() @IsNotEmpty() @MaxLength(1000) resources!: string;
}

export class ConfigureManagementReviewAuthorityDto {
  @Expose({ name: 'user_id' })
  @IsUUID('4', { message: 'La persona delegada no es válida.' })
  userId!: string;
  @Expose({ name: 'role_title' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  roleTitle!: string;
  @Expose({ name: 'valid_from' })
  @IsDateString()
  validFrom!: string;
  @Expose({ name: 'valid_until' })
  @IsDateString()
  validUntil!: string;
  @Expose({ name: 'designation_evidence_document_id' })
  @IsUUID('4', { message: 'El soporte de designación no es válido.' })
  designationEvidenceDocumentId!: string;
}

export class CloseManagementReviewDto {
  @IsBoolean() confirmed!: boolean;
}

export class RecordManagementReviewCommunicationDto {
  @Expose({ name: 'communicated_on' })
  @IsDateString({}, { message: 'La fecha de comunicación no es válida.' })
  communicatedOn!: string;
  @IsString() @IsNotEmpty() @MaxLength(180) medium!: string;
  @Expose({ name: 'covers_committee' })
  @IsBoolean()
  coversCommittee!: boolean;
  @Expose({ name: 'covers_sst_responsible' })
  @IsBoolean()
  coversSstResponsible!: boolean;
  @Expose({ name: 'evidence_document_id' })
  @IsUUID('4', { message: 'El soporte de comunicación no es válido.' })
  evidenceDocumentId!: string;
}
