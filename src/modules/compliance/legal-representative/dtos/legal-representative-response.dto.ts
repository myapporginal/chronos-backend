import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class ApiResponseEnvelopeDto {
  @ApiProperty({ type: Object, nullable: true, example: null })
  metadata!: null;

  @ApiProperty({ type: Object, nullable: true, example: null })
  errors!: null;
}

export class LegalRepresentativeDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Laura' })
  first_name!: string;

  @ApiProperty({ example: 'Gómez' })
  last_name!: string;

  @ApiProperty({ example: 'laura@empresa.com' })
  email!: string;

  @ApiProperty({ example: 'CC' })
  document_type!: string;

  @ApiProperty({ example: '1098765432' })
  document_number!: string;

  @ApiProperty({ example: 'Representante legal' })
  job_title!: string;

  @ApiProperty({ enum: ['pending_activation', 'active'] })
  access_status!: string;
}

export class ActivationLinkDto {
  @ApiProperty({ example: 'a1b2c3...' })
  token!: string;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;
}

export class LegalRepresentativeSavedDto {
  @ApiProperty({ type: LegalRepresentativeDto })
  representative!: LegalRepresentativeDto;

  @ApiPropertyOptional({ type: ActivationLinkDto, nullable: true })
  activation!: ActivationLinkDto | null;
}

export class ActivationPreviewDto {
  @ApiProperty({ example: 'Laura Gómez' })
  representative_name!: string;

  @ApiProperty({ example: 'Empresa Segura SAS' })
  company_name!: string;

  @ApiProperty({ example: 'laura@empresa.com' })
  email!: string;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;
}

export class ActivationLinkApiResponseDto extends ApiResponseEnvelopeDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: ActivationLinkDto })
  data!: ActivationLinkDto;
}

export class LegalRepresentativeSavedApiResponseDto extends ApiResponseEnvelopeDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: LegalRepresentativeSavedDto })
  data!: LegalRepresentativeSavedDto;
}

export class ActivationPreviewApiResponseDto extends ApiResponseEnvelopeDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: ActivationPreviewDto })
  data!: ActivationPreviewDto;
}

export class DesignationCompanySnapshotDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  nit!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty()
  department!: string;
}

export class DesignationResponsibleSnapshotDto {
  @ApiProperty()
  full_name!: string;

  @ApiProperty()
  document_type!: string;

  @ApiProperty()
  document_number!: string;

  @ApiProperty({ format: 'date' })
  designation_date!: string;
}

export class DesignationRepresentativeSnapshotDto {
  @ApiProperty()
  full_name!: string;

  @ApiProperty()
  document_type!: string;

  @ApiProperty()
  document_number!: string;

  @ApiProperty()
  job_title!: string;
}

export class DesignationLetterDto {
  @ApiProperty({ type: DesignationCompanySnapshotDto })
  company!: DesignationCompanySnapshotDto;

  @ApiProperty({ type: DesignationResponsibleSnapshotDto })
  responsible!: DesignationResponsibleSnapshotDto;

  @ApiProperty({ type: DesignationRepresentativeSnapshotDto })
  representative!: DesignationRepresentativeSnapshotDto;

  @ApiProperty({ format: 'date-time' })
  accepted_at!: string;
}

export class DesignationLetterApiResponseDto extends ApiResponseEnvelopeDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: DesignationLetterDto })
  data!: DesignationLetterDto;
}

export class DesignationAcceptanceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  accepted_at!: string;

  @ApiProperty({ example: 'Laura Gómez' })
  accepted_by!: string;

  @ApiProperty()
  is_current!: boolean;
}

export class DesignationStateDto {
  @ApiProperty({
    enum: [
      'missing_representative',
      'pending_activation',
      'missing_responsible',
      'pending_acceptance',
      'accepted',
      'needs_reacceptance',
    ],
  })
  status!: string;

  @ApiProperty()
  can_accept!: boolean;

  @ApiPropertyOptional({ type: DesignationAcceptanceDto, nullable: true })
  acceptance!: DesignationAcceptanceDto | null;

  @ApiProperty()
  letter_available!: boolean;
}

export class DesignationStateApiResponseDto extends ApiResponseEnvelopeDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: DesignationStateDto })
  data!: DesignationStateDto;
}

export class EmptyApiResponseDto extends ApiResponseEnvelopeDto {
  @ApiProperty({ example: 201 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: Object, nullable: true, example: null })
  data!: null;
}
