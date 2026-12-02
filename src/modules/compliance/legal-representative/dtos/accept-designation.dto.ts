import { ApiProperty } from '@nestjs/swagger';
import { Equals } from 'class-validator';

export class AcceptDesignationDto {
  @ApiProperty({
    example: true,
    description:
      'Confirmación expresa de la designación y de la autoridad del representante.',
  })
  @Equals(true, { message: 'Debes confirmar expresamente la designación.' })
  confirmed!: boolean;
}
