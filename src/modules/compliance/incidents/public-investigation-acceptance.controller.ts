import { PublicRoute } from '@common/decorators/is-public-route.decorator';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConfirmPublicInvestigationAcceptanceDto } from './dtos/investigation-workflow.dto';
import { WorkEventInvestigationWorkflowService } from './work-event-investigation-workflow.service';

@Controller({ path: 'public/investigation-acceptances', version: '1' })
@ApiTags('Aceptación pública de investigaciones SST')
export class PublicInvestigationAcceptanceController {
  constructor(
    private readonly workflow: WorkEventInvestigationWorkflowService,
  ) {}

  @Get(':token')
  @PublicRoute()
  @ApiOperation({ summary: 'Consultar una solicitud temporal de aceptación' })
  async preview(@Param('token') token: string) {
    return {
      detail: 'Solicitud de aceptación consultada correctamente.',
      data: await this.workflow.previewPublic(token),
    };
  }

  @Post(':token/confirm')
  @PublicRoute()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Aceptar una versión revisada de la investigación',
    description:
      'La constancia es trazable y no se presenta como firma electrónica avanzada.',
  })
  async confirm(
    @Param('token') token: string,
    @Body() _dto: ConfirmPublicInvestigationAcceptanceDto,
  ) {
    void _dto;
    return {
      detail: 'Aceptación registrada correctamente.',
      data: await this.workflow.confirmPublic(token),
    };
  }
}
