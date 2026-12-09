import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CloseManagementReviewDto,
  ConfigureManagementReviewAuthorityDto,
  RecordManagementReviewCommunicationDto,
  SaveManagementReviewDecisionDto,
  SaveManagementReviewSetupDto,
  SaveManagementReviewTopicDto,
} from './management-review.dto';
import { ManagementReviewService } from './management-review.service';

@Controller({ path: 'compliance/management-reviews', version: '1' })
@ApiTags('Cumplimiento - Revisión por la alta dirección')
@ApiBearerAuth()
export class ManagementReviewController {
  constructor(private readonly service: ManagementReviewService) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({ summary: 'Consultar la revisión anual y sus fuentes' })
  async overview(
    @Param('year', ParseIntPipe) year: number,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Revisión anual obtenida.',
      data: await this.service.overview(this.tenant(req), req.user.sub, year),
    };
  }

  @Put(':year/setup')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Iniciar la revisión y registrar participantes' })
  async setup(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: SaveManagementReviewSetupDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Revisión iniciada.',
      data: await this.service.saveSetup(
        this.tenant(req),
        req.user.sub,
        year,
        dto,
      ),
    };
  }

  @Put(':year/topics/:topicKey')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Guardar la conclusión de un tema de revisión' })
  async topic(
    @Param('year', ParseIntPipe) year: number,
    @Param('topicKey') topicKey: string,
    @Body() dto: SaveManagementReviewTopicDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Tema revisado.',
      data: await this.service.saveTopic(
        this.tenant(req),
        req.user.sub,
        year,
        topicKey,
        dto,
      ),
    };
  }

  @Put(':year/decisions/:decisionId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Crear o actualizar una decisión de la revisión' })
  async decision(
    @Param('year', ParseIntPipe) year: number,
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @Body() dto: SaveManagementReviewDecisionDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Decisión guardada.',
      data: await this.service.saveDecision(
        this.tenant(req),
        req.user.sub,
        year,
        decisionId,
        dto,
      ),
    };
  }

  @Delete(':year/decisions/:decisionId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Retirar una decisión del borrador' })
  async removeDecision(
    @Param('year', ParseIntPipe) year: number,
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Decisión retirada.',
      data: await this.service.removeDecision(
        this.tenant(req),
        req.user.sub,
        year,
        decisionId,
      ),
    };
  }

  @Post(':year/authority')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('accept:compliance-documents:own-company')
  @ApiOperation({
    summary: 'Registrar una delegación vigente de alta dirección',
  })
  async authority(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: ConfigureManagementReviewAuthorityDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Delegación registrada.',
      data: await this.service.configureAuthority(
        this.tenant(req),
        req.user.sub,
        year,
        dto,
      ),
    };
  }

  @Post(':year/close')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('accept:compliance-documents:own-company')
  @ApiOperation({
    summary: 'Aceptar y cerrar la revisión con snapshot inmutable',
  })
  async close(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: CloseManagementReviewDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!dto.confirmed) {
      throw new ValidationException([
        {
          field: 'confirmed',
          message: 'Confirma la declaración antes de cerrar.',
        },
      ]);
    }
    return {
      detail: 'Revisión cerrada.',
      data: await this.service.close(this.tenant(req), req.user.sub, year),
    };
  }

  @Post(':year/communications')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Registrar la comunicación de resultados' })
  async communicate(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: RecordManagementReviewCommunicationDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Comunicación registrada.',
      data: await this.service.recordCommunication(
        this.tenant(req),
        req.user.sub,
        year,
        dto,
      ),
    };
  }

  @Post(':year/decisions/:decisionId/project')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Proyectar una decisión al Plan Anual siguiente' })
  async project(
    @Param('year', ParseIntPipe) year: number,
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Decisión proyectada al Plan Anual.',
      data: await this.service.projectDecision(
        this.tenant(req),
        req.user.sub,
        year,
        decisionId,
      ),
    };
  }

  private tenant(req: RequestWithUser): string {
    if (!req.tenantId) throw new UnauthorizedException();
    return req.tenantId;
  }
}
