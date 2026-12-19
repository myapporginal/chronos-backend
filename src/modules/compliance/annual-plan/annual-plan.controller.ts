import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Put,
  Request,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { hasExpectedFileSignature } from '../responsible-sst/services/evidence-file-signature';
import {
  AnnualPlanService,
  UploadedAnnualPlanFile,
} from './annual-plan.service';
import {
  IncorporateSuggestionDto,
  UpsertAnnualPlanDto,
  UpsertPlanActivityDto,
  UpsertStandardImprovementDto,
} from './dtos/annual-plan.dto';
import { AnnualPlanOverviewApiResponseDto } from './dtos/annual-plan-response.dto';
import { StandardImprovementService } from './services/standard-improvement.service';
import { PlanActivitySource } from './types/annual-plan.types';

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

@Controller({ path: 'compliance/annual-plans', version: '1' })
@ApiTags('Cumplimiento - Plan Anual de Trabajo')
@ApiBearerAuth()
export class AnnualPlanController {
  constructor(
    private readonly service: AnnualPlanService,
    private readonly improvements: StandardImprovementService,
  ) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar plan, sugerencias, avance y aceptación del año',
  })
  @ApiOkResponse({ type: AnnualPlanOverviewApiResponseDto })
  async getOverview(
    @Param('year', ParseIntPipe) year: number,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Plan anual obtenido correctamente.',
      data: await this.service.getOverview(req.tenantId, req.user.sub, year),
    };
  }

  @Put(':year')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Crear o actualizar la configuración general del plan',
  })
  @ApiOkResponse({ type: AnnualPlanOverviewApiResponseDto })
  async upsertPlan(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: UpsertAnnualPlanDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Plan anual guardado correctamente.',
      data: await this.service.upsertPlan(
        req.tenantId,
        req.user.sub,
        year,
        dto,
      ),
    };
  }

  @Put(':year/activities/:activityId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Crear o actualizar una actividad manual del plan' })
  @ApiOkResponse({ type: AnnualPlanOverviewApiResponseDto })
  async upsertActivity(
    @Param('year', ParseIntPipe) year: number,
    @Param('activityId') activityId: string,
    @Body() dto: UpsertPlanActivityDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Actividad guardada correctamente.',
      data: await this.service.upsertActivity(
        req.tenantId,
        req.user.sub,
        year,
        activityId,
        dto,
      ),
    };
  }

  @Post(':year/suggestions/:source/:sourceId')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Revisar e incorporar una sugerencia al plan' })
  @ApiOkResponse({ type: AnnualPlanOverviewApiResponseDto })
  async incorporate(
    @Param('year', ParseIntPipe) year: number,
    @Param('source', new ParseEnumPipe(PlanActivitySource))
    source: PlanActivitySource,
    @Param('sourceId') sourceId: string,
    @Body() dto: IncorporateSuggestionDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Sugerencia incorporada al plan.',
      data: await this.service.incorporateSuggestion(
        req.tenantId,
        req.user.sub,
        year,
        source,
        sourceId,
        dto,
      ),
    };
  }

  @Put(':year/improvements/:standardCode')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary:
      'Crear o actualizar la mejora vinculada a una autoevaluación no conforme',
  })
  @ApiOkResponse({ type: AnnualPlanOverviewApiResponseDto })
  async upsertStandardImprovement(
    @Param('year', ParseIntPipe) year: number,
    @Param('standardCode') standardCode: string,
    @Body() dto: UpsertStandardImprovementDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    await this.improvements.upsert(
      req.tenantId,
      req.user.sub,
      year,
      standardCode.toUpperCase(),
      dto,
    );
    return {
      detail: 'Mejora vinculada al Plan Anual correctamente.',
      data: await this.service.getOverview(req.tenantId, req.user.sub, year),
    };
  }

  @Post(':year/activities/:activityId/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({
    summary: 'Cargar o reemplazar evidencia privada de una actividad',
  })
  @ApiOkResponse({ type: AnnualPlanOverviewApiResponseDto })
  async uploadEvidence(
    @Param('year', ParseIntPipe) year: number,
    @Param('activityId') activityId: string,
    @UploadedFile() file: UploadedAnnualPlanFile | undefined,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    this.validateFile(file);
    return {
      detail: 'Evidencia registrada correctamente.',
      data: await this.service.uploadEvidence(
        req.tenantId,
        req.user.sub,
        year,
        activityId,
        file,
      ),
    };
  }

  @Get('evidence/:evidenceId/download')
  @RequirePermissions('view:compliance:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOperation({ summary: 'Descargar evidencia privada de una actividad' })
  async download(
    @Param('evidenceId') evidenceId: string,
    @Request() req: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    if (!req.tenantId) throw new UnauthorizedException();
    const { evidence, content } = await this.service.downloadEvidence(
      req.tenantId,
      req.user.sub,
      evidenceId,
    );
    response.setHeader('Content-Type', evidence.mimeType);
    response.setHeader('Content-Length', content.length.toString());
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(evidence.originalName)}`,
    );
    response.send(content);
  }

  @Post(':year/accept')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('accept:annual-plan:own-company')
  @ApiOperation({
    summary: 'Aceptar la versión actual como representante legal',
  })
  @ApiOkResponse({ type: AnnualPlanOverviewApiResponseDto })
  async accept(
    @Param('year', ParseIntPipe) year: number,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Plan anual aceptado correctamente.',
      data: await this.service.accept(req.tenantId, req.user.sub, year),
    };
  }

  private validateFile(
    file: UploadedAnnualPlanFile | undefined,
  ): asserts file is UploadedAnnualPlanFile {
    if (!file)
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    if (
      !ALLOWED_MIME_TYPES.includes(file.mimetype) ||
      !hasExpectedFileSignature(file.mimetype, file.buffer)
    ) {
      throw new ValidationException([
        {
          field: 'file',
          message: 'El archivo debe ser PDF, JPG o PNG válido.',
        },
      ]);
    }
  }
}
