import { Expose, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateOrUpdatePositionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Centro de trabajo al que pertenece el cargo.',
  })
  @IsNotEmpty({ message: 'El centro de trabajo es obligatorio' })
  @IsUUID()
  @Expose({ name: 'work_center_id' })
  workCenterId!: string;

  @ApiProperty({
    example: 'Operario de producción',
    minLength: 3,
    maxLength: 200,
  })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @MinLength(3)
  @MaxLength(200)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  name!: string;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    example: 'Opera equipos y ejecuta tareas del proceso productivo.',
  })
  @IsOptional()
  @IsString({ message: 'La descripción debe ser una cadena de texto' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  description?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: Number,
    minimum: 1,
    maximum: 5,
    example: 3,
    description: 'Nivel de riesgo ocupacional asociado al cargo.',
  })
  @IsOptional()
  @IsNumber({}, { message: 'El nivel de riesgo debe ser un número' })
  @Min(1, { message: 'El nivel de riesgo debe ser mayor o igual a 1' })
  @Max(5, { message: 'El nivel de riesgo debe ser menor o igual a 5' })
  @Expose({ name: 'risk_level' })
  riskLevel?: number | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean({ message: 'El estado debe ser un booleano' })
  @Expose({ name: 'is_active' })
  isActive?: boolean;
}
