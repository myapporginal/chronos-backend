import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { TrainingEvaluationResult } from '../types/training.types';

export class RegisterManualAttendanceDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'employee_id' })
  @IsUUID('4', { message: 'La persona seleccionada no es válida.' })
  employeeId!: string;
}

export class ConfirmPublicAttendanceDto {
  @ApiProperty({ example: '1030123456' })
  @Expose({ name: 'document_number' })
  @IsString()
  @IsNotEmpty({ message: 'Ingresa tu número de documento.' })
  @MinLength(5)
  @MaxLength(30)
  documentNumber!: string;
}

export class RegisterTrainingEvaluationDto {
  @ApiProperty({
    enum: [TrainingEvaluationResult.PASSED, TrainingEvaluationResult.FAILED],
  })
  @IsEnum(TrainingEvaluationResult)
  result!: TrainingEvaluationResult;
}
