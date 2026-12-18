import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import { Controller, Put, Request } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ComplianceCycleApiResponseDto } from '../cycles/dtos/compliance-cycle-response.dto';
import { ComplianceDashboardService } from './compliance-dashboard.service';

@Controller({ path: 'compliance/dashboard', version: '1' })
@ApiTags('Cumplimiento - Tablero integrado')
@ApiBearerAuth()
export class ComplianceDashboardController {
  constructor(private readonly service: ComplianceDashboardService) {}

  @Put('current')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Sincronizar el tablero operativo de los 21 estándares',
  })
  @ApiOkResponse({ type: ComplianceCycleApiResponseDto })
  async current(
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Tablero de cumplimiento sincronizado correctamente.',
      data: await this.service.current(req.tenantId, req.user.sub),
    };
  }
}
