import { PublicRoute } from '@common/decorators/is-public-route.decorator';
import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { ServicePayload } from '@common/interfaces/api-response.interface';
import * as tenantPermissionsGuard from '@common/guards/tenant-permissions.guard';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ActivateLegalRepresentativeDto } from './dtos/activate-legal-representative.dto';
import { AcceptDesignationDto } from './dtos/accept-designation.dto';
import {
  ActivationLinkApiResponseDto,
  ActivationPreviewApiResponseDto,
  DesignationLetterApiResponseDto,
  EmptyApiResponseDto,
  LegalRepresentativeSavedApiResponseDto,
} from './dtos/legal-representative-response.dto';
import { UpsertLegalRepresentativeDto } from './dtos/upsert-legal-representative.dto';
import { DesignationService } from './designation.service';
import { LegalRepresentativeService } from './legal-representative.service';
import { ResponsibleSstService } from '../responsible-sst/responsible-sst.service';
import { ResponsibleOverviewApiResponseDto } from '../responsible-sst/dtos/responsible-response.dto';

@Controller({ path: 'compliance/responsible-sst', version: '1' })
@ApiTags('Cumplimiento - Representante legal')
@ApiBearerAuth()
export class LegalRepresentativeController {
  constructor(
    private readonly service: LegalRepresentativeService,
    private readonly designationService: DesignationService,
    private readonly responsibleService: ResponsibleSstService,
  ) {}

  @Put('legal-representative')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Crear o actualizar el perfil exclusivo del representante legal',
    description:
      'Si la cuenta aún no está activa, devuelve una credencial de un solo uso válida por 24 horas.',
  })
  @ApiOkResponse({ type: LegalRepresentativeSavedApiResponseDto })
  async save(
    @Body() dto: UpsertLegalRepresentativeDto,
    @Request() req: tenantPermissionsGuard.RequestWithUser,
  ) {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Perfil del representante legal guardado correctamente.',
      data: await this.service.saveProfile(req.tenantId, req.user.sub, dto),
    };
  }

  @Post('legal-representative/activation-link')
  @Header('Cache-Control', 'private, no-store')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Regenerar un enlace de activación válido por 24 horas',
  })
  @ApiOkResponse({ type: ActivationLinkApiResponseDto })
  async regenerateActivation(
    @Request() req: tenantPermissionsGuard.RequestWithUser,
  ) {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Enlace de activación regenerado correctamente.',
      data: await this.service.regenerateActivation(req.tenantId, req.user.sub),
    };
  }

  @Post('designation/accept')
  @Header('Cache-Control', 'private, no-store')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('accept:sst-designation:own-company')
  @ApiOperation({
    summary: 'Aceptar formalmente la designación del responsable del SG-SST',
    description:
      'Registra usuario, fecha, declaración y una copia inmutable de los datos. No constituye una firma electrónica certificada.',
  })
  @ApiOkResponse({ type: ResponsibleOverviewApiResponseDto })
  async acceptDesignation(
    @Body() _dto: AcceptDesignationDto,
    @Request() req: tenantPermissionsGuard.RequestWithUser,
  ) {
    if (!req.tenantId) throw new UnauthorizedException();
    await this.designationService.accept(req.tenantId, req.user.sub);
    return {
      detail: 'Designación aceptada y registrada correctamente.',
      data: await this.responsibleService.getOverview(
        req.tenantId,
        req.user.sub,
      ),
    };
  }

  @Get('designation/letter')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar los datos inmutables de la carta vigente',
  })
  @ApiOkResponse({ type: DesignationLetterApiResponseDto })
  async letter(@Request() req: tenantPermissionsGuard.RequestWithUser) {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Carta de designación obtenida correctamente.',
      data: await this.designationService.getCurrentLetter(req.tenantId),
    };
  }
}

@Controller({ path: 'auth/legal-representative', version: '1' })
@ApiTags('Autenticación - Representante legal')
export class LegalRepresentativeActivationController {
  constructor(private readonly service: LegalRepresentativeService) {}

  @Get('activation/:token')
  @Header('Cache-Control', 'no-store')
  @PublicRoute()
  @ApiOperation({ summary: 'Validar un enlace de activación sin consumirlo' })
  @ApiOkResponse({ type: ActivationPreviewApiResponseDto })
  async preview(@Param('token') token: string) {
    return {
      detail: 'Enlace de activación válido.',
      data: await this.service.previewActivation(token),
    };
  }

  @Post('activate')
  @Header('Cache-Control', 'no-store')
  @PublicRoute()
  @ApiOperation({
    summary:
      'Definir la contraseña y activar la cuenta del representante legal',
  })
  @ApiCreatedResponse({
    description: 'Cuenta activada correctamente.',
    type: EmptyApiResponseDto,
  })
  async activate(
    @Body() dto: ActivateLegalRepresentativeDto,
  ): Promise<ServicePayload<null>> {
    await this.service.activate(dto);
    return {
      detail: 'Cuenta activada correctamente. Ya puedes iniciar sesión.',
      data: null,
    };
  }
}
