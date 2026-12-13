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
  ParseIntPipe,
  ParseUUIDPipe,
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
  ApiConsumes,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { hasExpectedFileSignature } from '../responsible-sst/services/evidence-file-signature';
import {
  CreateMaintenanceExecutionDto,
  RescheduleMaintenancePlanDto,
  UpsertMaintenanceAssetDto,
  UpsertMaintenancePlanDto,
} from './maintenance.dto';
import {
  MaintenanceService,
  UploadedMaintenanceFile,
} from './maintenance.service';

@Controller({ path: 'compliance/maintenance', version: '1' })
@ApiTags('Cumplimiento - Mantenimiento')
@ApiBearerAuth()
export class MaintenanceController {
  constructor(private readonly service: MaintenanceService) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({ summary: 'Consultar el programa anual de mantenimiento' })
  overview(
    @Param('year', ParseIntPipe) year: number,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Programa de mantenimiento obtenido.',
      this.service.overview(this.tenant(request), year),
    );
  }

  @Put(':year/assets/:assetId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Crear o actualizar un activo sujeto a mantenimiento',
  })
  asset(
    @Param('year', ParseIntPipe) year: number,
    @Param('assetId', new ParseUUIDPipe({ version: '4' })) assetId: string,
    @Body() dto: UpsertMaintenanceAssetDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Activo guardado.',
      this.service.upsertAsset(
        this.tenant(request),
        request.user.sub,
        year,
        assetId,
        dto,
      ),
    );
  }

  @Put(':year/plans/:planId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Crear o actualizar un plan de mantenimiento' })
  plan(
    @Param('year', ParseIntPipe) year: number,
    @Param('planId', new ParseUUIDPipe({ version: '4' })) planId: string,
    @Body() dto: UpsertMaintenancePlanDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Plan de mantenimiento guardado.',
      this.service.upsertPlan(
        this.tenant(request),
        request.user.sub,
        year,
        planId,
        dto,
      ),
    );
  }

  @Post(':year/plans/:planId/reschedule')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Reprogramar el próximo mantenimiento con trazabilidad',
  })
  reschedule(
    @Param('year', ParseIntPipe) year: number,
    @Param('planId', new ParseUUIDPipe({ version: '4' })) planId: string,
    @Body() dto: RescheduleMaintenancePlanDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Mantenimiento reprogramado.',
      this.service.reschedule(
        this.tenant(request),
        request.user.sub,
        year,
        planId,
        dto,
      ),
    );
  }

  @Put(':year/plans/:planId/executions/:executionId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Registrar una ejecución inmutable de mantenimiento',
  })
  execution(
    @Param('year', ParseIntPipe) year: number,
    @Param('planId', new ParseUUIDPipe({ version: '4' })) planId: string,
    @Param('executionId', new ParseUUIDPipe({ version: '4' }))
    executionId: string,
    @Body() dto: CreateMaintenanceExecutionDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Ejecución de mantenimiento registrada.',
      this.service.createExecution(
        this.tenant(request),
        request.user.sub,
        year,
        planId,
        executionId,
        dto,
      ),
    );
  }

  @Post(':year/executions/:executionId/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Adjuntar el reporte de una ejecución de mantenimiento',
  })
  evidence(
    @Param('year', ParseIntPipe) year: number,
    @Param('executionId', new ParseUUIDPipe({ version: '4' }))
    executionId: string,
    @UploadedFile() file: UploadedMaintenanceFile | undefined,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    this.validateFile(file);
    return this.payload(
      'Reporte de mantenimiento guardado.',
      this.service.uploadEvidence(
        this.tenant(request),
        request.user.sub,
        year,
        executionId,
        file,
      ),
    );
  }

  @Get('evidence/:evidenceId/download')
  @RequirePermissions('view:compliance:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  async download(
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' }))
    evidenceId: string,
    @Request() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const { evidence, content } = await this.service.downloadEvidence(
      this.tenant(request),
      request.user.sub,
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

  private validateFile(
    file: UploadedMaintenanceFile | undefined,
  ): asserts file is UploadedMaintenanceFile {
    if (
      !file ||
      !['application/pdf', 'image/jpeg', 'image/png'].includes(file.mimetype) ||
      !hasExpectedFileSignature(file.mimetype, file.buffer)
    ) {
      throw new ValidationException([
        {
          field: 'file',
          message: 'Selecciona un archivo PDF, JPG o PNG válido.',
        },
      ]);
    }
  }

  private tenant(request: RequestWithUser): string {
    if (!request.tenantId) throw new UnauthorizedException();
    return request.tenantId;
  }

  private async payload(
    detail: string,
    value: Promise<unknown>,
  ): Promise<ServicePayload<unknown>> {
    return { detail, data: await value };
  }
}
