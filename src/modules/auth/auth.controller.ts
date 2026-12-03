import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Request,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dtos/login.dto';
import { PublicRoute } from '@common/decorators/is-public-route.decorator';
import * as tenantPermissionsGuard from '@common/guards/tenant-permissions.guard';
import { ServicePayload } from '@common/interfaces/api-response.interface';
import { MeDto } from '@modules/access-control/users/dtos/me.dto';
import { RegisterDto } from './dtos/register.dto';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { plainToInstance } from 'class-transformer';
import { User } from '@modules/access-control/users/user.entity';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  LoginApiResponseDto,
  MeApiResponseDto,
} from './dtos/auth-response.dto';
import { AllowPlatformAccess } from '@common/decorators/allow-platform-access.decorator';

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @PublicRoute()
  @ApiOperation({ summary: 'Iniciar sesión con correo y contraseña' })
  @ApiOkResponse({ type: LoginApiResponseDto })
  @ApiUnauthorizedResponse({
    description: 'Credenciales incorrectas o cuenta inactiva',
  })
  @ApiUnprocessableEntityResponse({
    description: 'Correo o contraseña con formato inválido',
  })
  async login(@Body() { email, password }: LoginDto) {
    return await this.authService.signIn(email, password);
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @PublicRoute()
  async register(@Body() registerDto: RegisterDto) {
    const company = plainToInstance(Company, registerDto.company, {
      ignoreDecorators: true,
    });
    const user = plainToInstance(User, registerDto.user, {
      ignoreDecorators: true,
    });

    return {
      detail: 'Usuario registrado correctamente.',
      data: await this.authService.register(company, user),
    };
  }

  @Get('me')
  @AllowPlatformAccess()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Obtener el perfil de la sesión actual' })
  @ApiOkResponse({ type: MeApiResponseDto })
  @ApiUnauthorizedResponse({ description: 'Token ausente, inválido o vencido' })
  async me(
    @Request() req: tenantPermissionsGuard.RequestWithUser,
  ): Promise<ServicePayload<MeDto>> {
    return {
      detail: 'Usuario obtenido correctamente.',
      data: await this.authService.me(req.user.sub),
    };
  }
}
