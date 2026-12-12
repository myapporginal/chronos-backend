import { Expose, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  HealthDiagnosisComponentKey,
  HEALTH_DIAGNOSIS_COMPONENT_KEYS,
} from './services/health-diagnosis-closure';

export class SaveHealthDiagnosisSetupDto {
  @Expose({ name: 'cutoff_date' })
  @IsDateString({}, { message: 'La fecha de corte debe ser válida.' })
  cutoffDate!: string;
}

export class HealthDiagnosisPriorityDto {
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre de la prioridad.' })
  @MaxLength(180)
  title!: string;

  @IsString()
  @IsNotEmpty({ message: 'Escribe la recomendación asociada.' })
  @MaxLength(1200)
  recommendation!: string;
}

export class SaveHealthDiagnosisReportDto {
  @Expose({ name: 'provider_name' })
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre del prestador.' })
  @MaxLength(180)
  providerName!: string;

  @Expose({ name: 'professional_name' })
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre del profesional.' })
  @MaxLength(180)
  professionalName!: string;

  @Expose({ name: 'professional_license' })
  @IsString()
  @MaxLength(100)
  professionalLicense!: string;

  @Expose({ name: 'issued_on' })
  @IsDateString({}, { message: 'La fecha de emisión debe ser válida.' })
  issuedOn!: string;

  @Expose({ name: 'period_start' })
  @IsDateString({}, { message: 'El inicio del periodo debe ser válido.' })
  periodStart!: string;

  @Expose({ name: 'period_end' })
  @IsDateString({}, { message: 'El fin del periodo debe ser válido.' })
  periodEnd!: string;

  @Expose({ name: 'evaluated_count' })
  @IsInt()
  @Min(1)
  evaluatedCount!: number;

  @Expose({ name: 'receiver_name' })
  @IsString()
  @IsNotEmpty({
    message: 'Escribe quién recibió el diagnóstico en la empresa.',
  })
  @MaxLength(180)
  receiverName!: string;

  @Expose({ name: 'is_anonymized' })
  @IsBoolean()
  isAnonymized!: boolean;

  @Expose({ name: 'completed_components' })
  @IsArray()
  @IsIn(HEALTH_DIAGNOSIS_COMPONENT_KEYS, { each: true })
  completedComponents!: HealthDiagnosisComponentKey[];

  @IsString()
  @IsNotEmpty({ message: 'Escribe la conclusión consolidada.' })
  @MaxLength(4000)
  conclusion!: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Registra al menos una prioridad.' })
  @ValidateNested({ each: true })
  @Type(() => HealthDiagnosisPriorityDto)
  priorities!: HealthDiagnosisPriorityDto[];
}

export class ReopenHealthDiagnosisDto {
  @IsString()
  @IsNotEmpty({ message: 'Explica por qué necesitas corregir el cierre.' })
  @MaxLength(500)
  reason!: string;
}
