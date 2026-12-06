import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  Equals,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ResourceType } from './resource-allocation.types';

export class UpsertResourceAllocationItemDto {
  @ApiProperty({ enum: ResourceType })
  @Expose({ name: 'resource_type' })
  @IsEnum(ResourceType, { message: 'Selecciona un tipo de recurso válido.' })
  resourceType!: ResourceType;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'El rubro es obligatorio.' })
  @MaxLength(180)
  category!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'La descripción es obligatoria.' })
  @MaxLength(1000)
  description!: string;

  @ApiProperty()
  @Expose({ name: 'funding_source' })
  @IsString()
  @IsNotEmpty({ message: 'La fuente de recursos es obligatoria.' })
  @MaxLength(180)
  fundingSource!: string;

  @ApiProperty({ minimum: 0.01, maximum: 9999999999999.99 })
  @Expose({ name: 'planned_amount' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9999999999999.99)
  plannedAmount!: number;

  @ApiProperty({ minimum: 0, maximum: 9999999999999.99 })
  @Expose({ name: 'executed_amount' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999999.99)
  executedAmount!: number;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'responsible_employee_id' })
  @IsOptional()
  @IsUUID('4', { message: 'La persona responsable no es válida.' })
  responsibleEmployeeId?: string;

  @ApiProperty()
  @Expose({ name: 'responsible_name' })
  @IsString()
  @IsNotEmpty({ message: 'La persona responsable es obligatoria.' })
  @MaxLength(180)
  responsibleName!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @Expose({ name: 'annual_plan_activity_id' })
  @IsOptional()
  @IsUUID('4', { message: 'La actividad del plan anual no es válida.' })
  annualPlanActivityId?: string;
}

export class ApproveResourceAllocationDto {
  @ApiProperty({ example: true })
  @Equals(true, { message: 'Confirma la declaración antes de aprobar.' })
  confirmed!: true;
}
