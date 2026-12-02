import { ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsOptional, IsUUID } from 'class-validator';

export class UploadPayrollEvidenceDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Obligatorio únicamente para soportes individuales de contratistas.',
  })
  @IsOptional()
  @IsUUID('4', { message: 'El trabajador seleccionado no es válido.' })
  @Expose({ name: 'employee_id' })
  employeeId?: string;
}
