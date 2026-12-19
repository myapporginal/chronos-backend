import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import { Body, Controller, Get, Param, Put, Request } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ComplianceCycleService } from './compliance-cycle.service';
import { ComplianceCycleApiResponseDto } from './dtos/compliance-cycle-response.dto';
import { UpdateStandardAssessmentDto } from './dtos/update-standard-assessment.dto';
import { UpdateStandardResponsibilityDto } from './dtos/update-standard-responsibility.dto';
import { allowedEvidenceTargetTypes } from '@modules/evidence/services/evidence-access-policy';

@Controller({ path: 'compliance/cycles', version: '1' })
@ApiTags('Cumplimiento - Ciclos y autoevaluación')
@ApiBearerAuth()
export class ComplianceCycleController {
  constructor(private readonly service: ComplianceCycleService) {}

  @Put('current')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary:
      'Inicializar o sincronizar el ciclo anual vigente y su aplicabilidad',
  })
  @ApiOkResponse({ type: ComplianceCycleApiResponseDto })
  async synchronizeCurrent(
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Ciclo de cumplimiento sincronizado correctamente.',
      data: await this.service.synchronizeCurrent(req.tenantId, req.user.sub),
    };
  }

  @Get('current/responsibility-options')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Listar personas activas disponibles para asignar' })
  async responsibilityOptions(
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Personas disponibles consultadas correctamente.',
      data: await this.service.getResponsibilityOptions(req.tenantId),
    };
  }

  @Put('current/assessments/:standardCode')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Registrar la autoevaluación explícita de un estándar',
  })
  @ApiOkResponse({ type: ComplianceCycleApiResponseDto })
  async updateAssessment(
    @Param('standardCode') standardCode: string,
    @Body() dto: UpdateStandardAssessmentDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Estado del estándar actualizado correctamente.',
      data: await this.service.updateAssessment(
        req.tenantId,
        req.user.sub,
        standardCode.toUpperCase(),
        dto,
        new Date(),
        allowedEvidenceTargetTypes(req.user.scopes ?? []),
      ),
    };
  }

  @Put('current/assessments/:standardCode/responsibility')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary:
      'Asignar la persona responsable y colaboradores de un estándar vigente',
  })
  @ApiOkResponse({ type: ComplianceCycleApiResponseDto })
  async updateResponsibility(
    @Param('standardCode') standardCode: string,
    @Body() dto: UpdateStandardResponsibilityDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Responsables del estándar actualizados correctamente.',
      data: await this.service.updateResponsibility(
        req.tenantId,
        req.user.sub,
        standardCode.toUpperCase(),
        dto,
      ),
    };
  }
}
