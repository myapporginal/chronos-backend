import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateCompanyProfileDto {
  @ApiProperty({ example: '901234567-8' })
  @IsNotEmpty({ message: 'El NIT es requerido.' })
  @IsString({ message: 'El NIT debe ser una cadena de texto.' })
  nit!: string;

  @ApiProperty({ example: 'Empresa Ejemplo S.A.S.' })
  @IsNotEmpty({ message: 'La razón social es requerida.' })
  @IsString({ message: 'La razón social debe ser una cadena de texto.' })
  name!: string;

  @ApiProperty({ name: 'economic_activity', example: '6201', maxLength: 10 })
  @Expose({ name: 'economic_activity' })
  @IsNotEmpty({ message: 'La actividad económica es requerida.' })
  @IsString({ message: 'La actividad económica debe ser una cadena de texto.' })
  @MaxLength(10, {
    message: 'La actividad económica debe tener máximo 10 caracteres.',
  })
  economicActivity!: string;

  @ApiProperty({ name: 'risk_class', minimum: 1, maximum: 5, example: 2 })
  @Expose({ name: 'risk_class' })
  @IsInt({ message: 'La clase de riesgo debe ser un número entero.' })
  @Min(1, { message: 'La clase de riesgo debe ser mayor o igual a 1.' })
  @Max(5, { message: 'La clase de riesgo debe ser menor o igual a 5.' })
  riskClass!: number;

  @ApiProperty({ name: 'employee_count', minimum: 1, example: 8 })
  @Expose({ name: 'employee_count' })
  @IsInt({ message: 'El número de trabajadores debe ser un número entero.' })
  @Min(1, { message: 'El número de trabajadores debe ser mayor o igual a 1.' })
  employeeCount!: number;

  @ApiProperty({ example: 'Medellín', maxLength: 100 })
  @IsString({ message: 'La ciudad debe ser una cadena de texto.' })
  @MaxLength(100, { message: 'La ciudad debe tener máximo 100 caracteres.' })
  city!: string;

  @ApiProperty({ example: 'Antioquia', maxLength: 100 })
  @IsString({ message: 'El departamento debe ser una cadena de texto.' })
  @MaxLength(100, { message: 'El departamento debe tener máximo 100 caracteres.' })
  department!: string;

  @ApiPropertyOptional({ name: 'arl_name', example: 'SURA', nullable: true })
  @Expose({ name: 'arl_name' })
  @IsOptional()
  @IsString({ message: 'El nombre de la ARL debe ser una cadena de texto.' })
  @MaxLength(100, { message: 'El nombre de la ARL debe tener máximo 100 caracteres.' })
  arlName?: string | null;
}
