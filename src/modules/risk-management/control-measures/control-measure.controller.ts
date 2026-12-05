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
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import {
  CompleteControlMeasureDto,
  UpsertControlMeasureDto,
} from './dtos/control-measure.dto';
import {
  ControlMeasureOverviewApiResponseDto,
  ControlMeasureOverviewDto,
} from './dtos/control-measure-response.dto';
import {
  ControlMeasureService,
  type UploadedControlMeasureFile,
} from './control-measure.service';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

@Controller({ path: 'control-measures', version: '1' })
@ApiTags('Gestión del riesgo - Medidas de prevención y control')
@ApiBearerAuth()
export class ControlMeasureController {
  constructor(private readonly service: ControlMeasureService) {}

  @Get()
  @RequirePermissions('view:risk-assessment:own-company')
  @ApiOperation({
    summary: 'Consultar medidas, cobertura y alertas de control',
  })
  @ApiOkResponse({ type: ControlMeasureOverviewApiResponseDto })
  async getOverview(
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<ControlMeasureOverviewDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Medidas de prevención y control obtenidas correctamente.',
      data: await this.service.getOverview(req.tenantId),
    };
  }

  @Post()
  @RequirePermissions('save:risk-assessment:own-company')
  @ApiOperation({ summary: 'Crear una medida de prevención o control' })
  @ApiOkResponse({ type: ControlMeasureOverviewApiResponseDto })
  async create(
    @Body() dto: UpsertControlMeasureDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<ControlMeasureOverviewDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Medida creada correctamente.',
      data: await this.service.create(req.tenantId, req.user.sub, dto),
    };
  }

  @Put(':measureId')
  @RequirePermissions('save:risk-assessment:own-company')
  @ApiOperation({ summary: 'Actualizar una medida de prevención o control' })
  @ApiOkResponse({ type: ControlMeasureOverviewApiResponseDto })
  async update(
    @Param('measureId', new ParseUUIDPipe({ version: '4' })) measureId: string,
    @Body() dto: UpsertControlMeasureDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<ControlMeasureOverviewDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Medida actualizada correctamente.',
      data: await this.service.update(
        req.tenantId,
        req.user.sub,
        measureId,
        dto,
      ),
    };
  }

  @Post(':measureId/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:risk-assessment:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_FILE_SIZE_BYTES } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Adjuntar o reemplazar evidencia de una medida' })
  @ApiOkResponse({ type: ControlMeasureOverviewApiResponseDto })
  async uploadEvidence(
    @Param('measureId', new ParseUUIDPipe({ version: '4' })) measureId: string,
    @UploadedFile() file: UploadedControlMeasureFile | undefined,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<ControlMeasureOverviewDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    this.validateFile(file, true);
    return {
      detail: 'Evidencia registrada correctamente.',
      data: await this.service.uploadEvidence(
        req.tenantId,
        req.user.sub,
        measureId,
        file!,
      ),
    };
  }

  @Post(':measureId/complete')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:risk-assessment:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_FILE_SIZE_BYTES } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        completion_date: { type: 'string', format: 'date' },
        effectiveness_rating: { type: 'integer', minimum: 1, maximum: 5 },
      },
    },
  })
  @ApiOperation({ summary: 'Completar una medida con evidencia de ejecución' })
  @ApiOkResponse({ type: ControlMeasureOverviewApiResponseDto })
  async complete(
    @Param('measureId', new ParseUUIDPipe({ version: '4' })) measureId: string,
    @Body() dto: CompleteControlMeasureDto,
    @UploadedFile() file: UploadedControlMeasureFile | undefined,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<ControlMeasureOverviewDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    this.validateFile(file, false);
    return {
      detail: 'Medida completada y evidencia conservada correctamente.',
      data: await this.service.complete(
        req.tenantId,
        req.user.sub,
        measureId,
        dto,
        file,
      ),
    };
  }

  @Get('evidence/:evidenceId/download')
  @RequirePermissions('view:risk-assessment:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOperation({ summary: 'Descargar evidencia privada de una medida' })
  async downloadEvidence(
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' }))
    evidenceId: string,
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

  private validateFile(
    file: UploadedControlMeasureFile | undefined,
    required: boolean,
  ): void {
    if (!file) {
      if (required) {
        throw new ValidationException([
          { field: 'file', message: 'Selecciona una evidencia para cargar.' },
        ]);
      }
      return;
    }
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new ValidationException([
        { field: 'file', message: 'Usa un archivo PDF, JPG o PNG.' },
      ]);
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new ValidationException([
        { field: 'file', message: 'El archivo no puede superar 10 MB.' },
      ]);
    }
  }
}
