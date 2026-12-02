import { ApiProperty } from '@nestjs/swagger';

export class LoginDataDto {
  @ApiProperty({
    description: 'Token JWT para autenticar las solicitudes protegidas',
  })
  access_token!: string;
}

class AuthRoleDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Administrador' })
  name!: string;
}

class AuthenticatedUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'admin@admin.com' })
  email!: string;

  @ApiProperty({ example: 'Administrador' })
  first_name!: string;

  @ApiProperty({ example: 'Chronos' })
  last_name!: string;

  @ApiProperty({ type: AuthRoleDto })
  role!: AuthRoleDto;

  @ApiProperty({ format: 'uuid' })
  company_id!: string;

  @ApiProperty({ type: [String] })
  scopes!: string[];
}

class ApiResponseEnvelopeDto {
  @ApiProperty({ type: Object, nullable: true, example: null })
  metadata!: null;

  @ApiProperty({ type: Object, nullable: true, example: null })
  errors!: null;
}

export class LoginApiResponseDto extends ApiResponseEnvelopeDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty({ example: 'Operación completada con éxito' })
  detail!: string;

  @ApiProperty({ type: LoginDataDto })
  data!: LoginDataDto;
}

export class MeApiResponseDto extends ApiResponseEnvelopeDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty({ example: 'Usuario obtenido correctamente.' })
  detail!: string;

  @ApiProperty({ type: AuthenticatedUserDto })
  data!: AuthenticatedUserDto;
}
