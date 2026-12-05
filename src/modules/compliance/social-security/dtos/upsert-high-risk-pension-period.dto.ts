import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class UpsertHighRiskPensionPeriodDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'employee_id' })
  @IsUUID('4', { message: 'El trabajador seleccionado no es válido.' })
  employeeId!: string;

  @ApiProperty({ type: String, format: 'date' })
  @Expose({ name: 'start_date' })
  @IsDateString({}, { message: 'La fecha inicial no es válida.' })
  startDate!: string;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @Expose({ name: 'end_date' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha final no es válida.' })
  endDate?: string | null;
}
