import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import { allowedEvidenceTargetTypes } from '@modules/evidence/services/evidence-access-policy';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Request,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { pipeline } from 'node:stream/promises';
import { ComplianceCycleService } from './compliance-cycle.service';
import { ComplianceCycleApiResponseDto } from './dtos/compliance-cycle-response.dto';
import { UpdateStandardAssessmentDto } from './dtos/update-standard-assessment.dto';
import { UpdateStandardResponsibilityDto } from './dtos/update-standard-responsibility.dto';
import { ComplianceExportService } from './services/compliance-export.service';
import type { ComplianceExportFile } from './services/compliance-export.service';

@Controller({ path: 'compliance/cycles', version: '1' })
@ApiTags('Cumplimiento - Ciclos y autoevaluación')
@ApiBearerAuth()
export class ComplianceCycleController {
  constructor(
    private readonly service: ComplianceCycleService,
    private readonly exportService: ComplianceExportService,
  ) {}

  @Get(':year/exports/:fileName')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Exportar la revisión en PDF o sus evidencias exactas en ZIP',
  })
  @ApiProduces('application/pdf', 'application/zip')
  exportFile(
    @Param('fileName') fileName: string,
    @Param('year', ParseIntPipe) year: number,
    @Request() req: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const format = EXPORT_FORMATS[fileName];
    if (!format) throw new NotFoundException();
    return this.exportCycleFile(format, year, req, response);
  }

  private async exportCycleFile(
    format: 'pdf' | 'zip',
    year: number,
    req: RequestWithUser,
    response: Response,
  ): Promise<void> {
    if (!req.tenantId) throw new UnauthorizedException();
    const args = [
      req.tenantId,
      req.user.sub,
      year,
      allowedEvidenceTargetTypes(requestScopes(req)),
    ] as const;
    const file =
      format === 'pdf'
        ? await this.exportService.reviewPdf(...args)
        : await this.exportService.evidenceZip(...args);
    await this.sendFile(response, file);
  }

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
        allowedEvidenceTargetTypes(requestScopes(req)),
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

  private async sendFile(
    response: Response,
    file: ComplianceExportFile,
  ): Promise<void> {
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    await pipeline(file.stream, response);
  }
}

const EXPORT_FORMATS: Readonly<Record<string, 'pdf' | 'zip'>> = {
  'review.pdf': 'pdf',
  'evidence.zip': 'zip',
};

function requestScopes(req: RequestWithUser): string[] {
  return Array.isArray(req.user.scopes) ? req.user.scopes : [];
}
