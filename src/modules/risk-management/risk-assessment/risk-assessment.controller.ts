import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import {
  CreateOrUpdateRiskAssessmentDto,
  RiskAssessmentQueryDto,
} from './dtos/create-or-update.dto';
import {
  RiskAssessmentCatalogApiResponseDto,
  RiskAssessmentListApiResponseDto,
  RiskAssessmentResponseDto,
  RiskAssessmentSavedApiResponseDto,
} from './dtos/risk-assessment-response.dto';
import { RiskAssessmentService } from './risk-assessment.service';

@Controller({ path: 'assessments', version: '1' })
@ApiTags('Gestión del riesgo - Matriz de peligros')
@ApiBearerAuth()
export class RiskAssessmentController {
  constructor(private readonly service: RiskAssessmentService) {}

  @Get()
  @RequirePermissions('view:risk-assessment:own-company')
  @ApiOperation({
    summary: 'Consultar la matriz de peligros de la empresa',
  })
  @ApiOkResponse({ type: RiskAssessmentListApiResponseDto })
  async findAll(
    @Query() query: RiskAssessmentQueryDto,
    @Request() req: RequestWithUser,
  ) {
    if (!req.tenantId) throw new UnauthorizedException();
    return this.service.findAllForTenant(query, req.tenantId);
  }

  @Get('catalog')
  @RequirePermissions('view:risk-assessment:own-company')
  @ApiOperation({
    summary: 'Consultar catálogos disponibles para valorar riesgos',
  })
  @ApiOkResponse({ type: RiskAssessmentCatalogApiResponseDto })
  async getCatalog(@Request() req: RequestWithUser) {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Catálogos de la matriz obtenidos correctamente.',
      data: await this.service.getCatalog(req.tenantId),
    };
  }

  @Post()
  @RequirePermissions('save:risk-assessment:own-company')
  @ApiOperation({ summary: 'Crear una valoración de riesgo' })
  @ApiCreatedResponse({ type: RiskAssessmentSavedApiResponseDto })
  async create(
    @Body() dto: CreateOrUpdateRiskAssessmentDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<RiskAssessmentResponseDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Valoración de riesgo creada correctamente.',
      data: await this.service.createForTenant(
        randomUUID(),
        dto,
        req.tenantId,
        req.user.sub,
      ),
    };
  }

  @Put(':assessmentId')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:risk-assessment:own-company')
  @ApiOperation({ summary: 'Actualizar una valoración de riesgo' })
  @ApiOkResponse({ type: RiskAssessmentSavedApiResponseDto })
  async update(
    @Param('assessmentId', new ParseUUIDPipe({ version: '4' }))
    assessmentId: string,
    @Body() dto: CreateOrUpdateRiskAssessmentDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<RiskAssessmentResponseDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Valoración de riesgo actualizada correctamente.',
      data: await this.service.updateForTenant(assessmentId, dto, req.tenantId),
    };
  }
}
