import { IsEmail, IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'admin@admin.com' })
  @IsEmail({}, { message: 'Formato de email inválido' })
  email!: string;

  @ApiProperty({ example: '123456789', minLength: 8, maxLength: 128 })
  @IsString({ message: 'La contraseña debe ser texto' })
  @Length(8, 128, {
    message: 'La contraseña debe tener entre 8 y 128 caracteres',
  })
  password!: string;
}
