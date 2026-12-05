import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PayrollEvidenceType,
  PayrollPeriodStatus,
} from '../types/payroll.types';

class PayrollWorkerReferenceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Ana' })
  first_name!: string;

  @ApiProperty({ example: 'Pérez' })
  last_name!: string;

  @ApiProperty({ example: '1030123456' })
  document_number!: string;
}

class PayrollEvidenceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: PayrollEvidenceType })
  evidence_type!: PayrollEvidenceType;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  employee_id!: string | null;

  @ApiProperty({ example: 'planilla-2026-12.pdf' })
  original_name!: string;

  @ApiProperty({ example: 'application/pdf' })
  mime_type!: string;

  @ApiProperty({ example: 245760 })
  size_bytes!: number;

  @ApiProperty({ example: 1 })
  version!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  uploaded_at!: Date;
}

class ContractorPayrollCoverageDto extends PayrollWorkerReferenceDto {
  @ApiProperty()
  has_support!: boolean;

  @ApiPropertyOptional({ type: PayrollEvidenceDto, nullable: true })
  evidence!: PayrollEvidenceDto | null;
}

class HighRiskPayrollCoverageDto extends PayrollWorkerReferenceDto {
  @ApiProperty()
  has_support!: boolean;

  @ApiPropertyOptional({ type: PayrollEvidenceDto, nullable: true })
  evidence!: PayrollEvidenceDto | null;
}

class HighRiskPensionPeriodDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) employee_id!: string;
  @ApiProperty() employee_name!: string;
  @ApiProperty({ type: String, format: 'date' }) start_date!: string;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  end_date!: string | null;
}

class PayrollPeriodDto {
  @ApiProperty({ example: '2026-12', pattern: '^\\d{4}-(0[1-9]|1[0-2])$' })
  period!: string;

  @ApiProperty({ enum: PayrollPeriodStatus })
  status!: PayrollPeriodStatus;

  @ApiProperty()
  missing_company_evidence!: boolean;

  @ApiProperty({ example: 3 })
  employee_count!: number;

  @ApiProperty({ example: 2 })
  contractor_count!: number;

  @ApiProperty({ example: 1 })
  supported_contractor_count!: number;

  @ApiPropertyOptional({ type: PayrollEvidenceDto, nullable: true })
  company_evidence!: PayrollEvidenceDto | null;

  @ApiProperty({ type: [ContractorPayrollCoverageDto] })
  contractors!: ContractorPayrollCoverageDto[];

  @ApiProperty({ type: [HighRiskPayrollCoverageDto] })
  high_risk_workers!: HighRiskPayrollCoverageDto[];
}

export class PayrollOverviewDto {
  @ApiProperty({ example: 2026 })
  year!: number;

  @ApiProperty({ example: '2026-12' })
  current_period!: string;

  @ApiProperty({ type: [PayrollPeriodDto] })
  periods!: PayrollPeriodDto[];

  @ApiProperty({ type: [PayrollWorkerReferenceDto] })
  employees!: PayrollWorkerReferenceDto[];

  @ApiProperty({ type: [HighRiskPensionPeriodDto] })
  high_risk_pension_periods!: HighRiskPensionPeriodDto[];

  @ApiProperty({
    example:
      'El estado refleja archivos registrados y cobertura documental; no certifica el pago ni el cumplimiento.',
  })
  validation_scope!: string;
}

export class PayrollOverviewApiResponseDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: PayrollOverviewDto })
  data!: PayrollOverviewDto;

  @ApiProperty({ type: Object, nullable: true, example: null })
  metadata!: null;

  @ApiProperty({ type: Object, nullable: true, example: null })
  errors!: null;
}
