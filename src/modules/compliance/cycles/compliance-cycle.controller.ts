import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import { Body, Controller, Param, Put, Request } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ComplianceCycleService } from './compliance-cycle.service';
import { ComplianceCycleApiResponseDto } from './dtos/compliance-cycle-response.dto';
import { UpdateStandardAssessmentDto } from './dtos/update-standard-assessment.dto';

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

  @Put('current/assessments/:standardCode')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Actualizar preparación y autoevaluación de un estándar',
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
      ),
    };
  }
}
