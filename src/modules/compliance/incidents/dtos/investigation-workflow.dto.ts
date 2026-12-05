import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  Equals,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { InvestigationAcceptanceKind } from '../types/work-event.types';

export enum InvestigationReviewDecision {
  APPROVE = 'approve',
  RETURN = 'return',
}

export class ReviewInvestigationDto {
  @ApiProperty({ enum: InvestigationReviewDecision })
  @IsEnum(InvestigationReviewDecision)
  decision!: InvestigationReviewDecision;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes!: string | null;
}

export class AcceptInvestigationAsRepresentativeDto {
  @ApiProperty({
    enum: [
      InvestigationAcceptanceKind.LEGAL_REPRESENTATIVE,
      InvestigationAcceptanceKind.DELEGATE,
    ],
  })
  @Expose({ name: 'signer_kind' })
  @IsEnum(InvestigationAcceptanceKind)
  signerKind!:
    | InvestigationAcceptanceKind.LEGAL_REPRESENTATIVE
    | InvestigationAcceptanceKind.DELEGATE;

  @ApiPropertyOptional({ nullable: true })
  @Expose({ name: 'delegation_reference' })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  delegationReference!: string | null;

  @ApiProperty({ example: true })
  @Expose({ name: 'declaration_accepted' })
  @Equals(true, { message: 'Debes confirmar expresamente la aceptación.' })
  declarationAccepted!: boolean;
}

export class ConfirmPublicInvestigationAcceptanceDto {
  @ApiProperty({ example: true })
  @Expose({ name: 'declaration_accepted' })
  @Equals(true, { message: 'Debes confirmar expresamente la aceptación.' })
  declarationAccepted!: boolean;
}

export class ReopenInvestigationDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  @MaxLength(1000)
  reason!: string;
}
