import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class ActivateLegalRepresentativeDto {
  @ApiProperty({ description: 'Token de un solo uso recibido en el enlace' })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  token!: string;

  @ApiProperty({ minLength: 10, maxLength: 72 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,72}$/, {
    message:
      'La contraseña debe tener al menos 10 caracteres, mayúscula, minúscula, número y símbolo.',
  })
  password!: string;

  @ApiProperty({ minLength: 10, maxLength: 72 })
  @IsString()
  password_confirmation!: string;
}
