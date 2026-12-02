import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Company } from '../companies.entity';
import { ApplicabilityDto } from './applicability.dto';

export class CompanyProfileDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: '901234567-8' })
  nit!: string;

  @ApiProperty({ example: 'Empresa Ejemplo S.A.S.' })
  name!: string;

  @ApiProperty({ example: '6201' })
  economic_activity!: string;

  @ApiProperty({ minimum: 1, maximum: 5, example: 2 })
  risk_class!: number;

  @ApiProperty({ minimum: 1, example: 8 })
  employee_count!: number;

  @ApiProperty({ example: 'Medellín' })
  city!: string;

  @ApiProperty({ example: 'Antioquia' })
  department!: string;

  @ApiPropertyOptional({ example: 'SURA', nullable: true })
  arl_name!: string | null;
}

export class CompanyProfileResponseDto {
  @ApiProperty({ type: CompanyProfileDto })
  company!: Company;

  @ApiProperty({ type: ApplicabilityDto })
  applicability!: ApplicabilityDto;
}

export class CompanyProfileApiResponseDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty({ example: 'Perfil de empresa obtenido correctamente.' })
  detail!: string;

  @ApiProperty({ type: CompanyProfileResponseDto })
  data!: CompanyProfileResponseDto;

  @ApiProperty({ type: Object, nullable: true, example: null })
  metadata!: null;

  @ApiProperty({ type: Object, nullable: true, example: null })
  errors!: null;
}
