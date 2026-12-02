import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class ApproveRiskMatrixDto {
  @ApiProperty({ minimum: 1, example: 1 })
  @Expose({ name: 'expected_version' })
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @ApiProperty({ example: true })
  @Expose({ name: 'declaration_accepted' })
  @IsBoolean()
  @Equals(true, { message: 'Debes confirmar la declaración técnica.' })
  declarationAccepted!: boolean;

  @ApiPropertyOptional({ maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class RiskMatrixResponsibleDto {
  @ApiProperty() name!: string;
  @ApiProperty() license_number!: string;
  @ApiProperty({ type: String, format: 'date' }) license_expires_at!: string;
}

export class RiskMatrixBlockerDto {
  @ApiProperty() code!: string;
  @ApiProperty() message!: string;
}

export class RiskMatrixVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() assessment_count!: number;
  @ApiProperty() technical_responsible_name!: string;
  @ApiProperty() approved_by_name!: string;
  @ApiProperty({ type: String, format: 'date-time' }) approved_at!: Date;
  @ApiPropertyOptional({ nullable: true }) note!: string | null;
  @ApiProperty() snapshot_hash!: string;
}

export class RiskMatrixWorkflowDto {
  @ApiProperty({ enum: ['draft', 'approved'] }) status!: 'draft' | 'approved';
  @ApiProperty() current_version!: number;
  @ApiProperty() assessment_count!: number;
  @ApiProperty() can_approve!: boolean;
  @ApiProperty({ type: [RiskMatrixBlockerDto] })
  blockers!: RiskMatrixBlockerDto[];
  @ApiPropertyOptional({ type: RiskMatrixResponsibleDto, nullable: true })
  technical_responsible!: RiskMatrixResponsibleDto | null;
  @ApiProperty({ type: [RiskMatrixVersionDto] })
  versions!: RiskMatrixVersionDto[];
  @ApiProperty() declaration!: string;
}

export class RiskMatrixWorkflowApiResponseDto {
  @ApiProperty() status!: number;
  @ApiProperty() detail!: string;
  @ApiProperty({ type: RiskMatrixWorkflowDto }) data!: RiskMatrixWorkflowDto;
  @ApiProperty({ type: Object, nullable: true, example: null }) metadata!: null;
  @ApiProperty({ type: Object, nullable: true, example: null }) errors!: null;
}
