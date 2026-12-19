import { ApiProperty } from '@nestjs/swagger';
import { Expose, Transform, type TransformFnParams } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class UpdateStandardResponsibilityDto {
  @ApiProperty({ format: 'uuid' })
  @Expose({ name: 'primary_employee_id' })
  @IsUUID('4', { message: 'Selecciona una persona responsable válida.' })
  primaryEmployeeId!: string;

  @ApiProperty({ type: [String], format: 'uuid', maxItems: 50, default: [] })
  @Expose({ name: 'collaborator_employee_ids' })
  @Transform(({ value }: TransformFnParams): unknown[] =>
    Array.isArray(value) ? (value as unknown[]) : [],
  )
  @IsArray({ message: 'Los colaboradores deben enviarse como una lista.' })
  @ArrayMaxSize(50, { message: 'No puedes asignar más de 50 colaboradores.' })
  @ArrayUnique({ message: 'Una persona no puede repetirse como colaboradora.' })
  @IsUUID('4', {
    each: true,
    message: 'Selecciona colaboradores válidos.',
  })
  collaboratorEmployeeIds: string[] = [];
}
