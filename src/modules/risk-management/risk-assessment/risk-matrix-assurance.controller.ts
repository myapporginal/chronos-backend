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
  RegisterRiskMatrixParticipationDto,
  ReportRiskMatrixChangeDto,
  RiskMatrixAssuranceApiResponseDto,
  RiskMatrixAssuranceDto,
  UploadRiskMatrixArlEvidenceDto,
} from './dtos/risk-matrix-assurance.dto';
import {
  RiskMatrixAssuranceService,
  type UploadedRiskMatrixFile,
} from './risk-matrix-assurance.service';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

@Controller({ path: 'assessments', version: '1' })
@ApiTags('Gestión del riesgo - Evidencia y seguimiento')
@ApiBearerAuth()
export class RiskMatrixAssuranceController {
  constructor(private readonly service: RiskMatrixAssuranceService) {}

  @Get('assurance')
  @RequirePermissions('view:risk-assessment:own-company')
  @ApiOperation({
    summary: 'Consultar evidencia, participación y revisión de la matriz',
  })
  @ApiOkResponse({ type: RiskMatrixAssuranceApiResponseDto })
  async getOverview(
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<RiskMatrixAssuranceDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Seguimiento de la matriz obtenido correctamente.',
      data: await this.service.getOverview(req.tenantId),
    };
  }

  @Post('arl-evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:risk-assessment:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_FILE_SIZE_BYTES } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'visit_date'],
      properties: {
        file: { type: 'string', format: 'binary' },
        visit_date: { type: 'string', format: 'date' },
        notes: { type: 'string', maxLength: 1000 },
      },
    },
  })
  @ApiOperation({
    summary: 'Cargar o reemplazar la constancia privada de la ARL',
  })
  @ApiOkResponse({ type: RiskMatrixAssuranceApiResponseDto })
  async uploadArlEvidence(
    @Body() dto: UploadRiskMatrixArlEvidenceDto,
    @UploadedFile() file: UploadedRiskMatrixFile | undefined,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<RiskMatrixAssuranceDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    this.validateFile(file);
    return {
      detail: 'Evidencia de acompañamiento ARL registrada correctamente.',
      data: await this.service.uploadArlEvidence(
        req.tenantId,
        req.user.sub,
        dto,
        file,
      ),
    };
  }

  @Get('arl-evidence/:evidenceId/download')
  @RequirePermissions('view:risk-assessment:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOperation({
    summary: 'Descargar una evidencia privada de acompañamiento ARL',
  })
  async downloadArlEvidence(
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

  @Post('participation')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:risk-assessment:own-company')
  @ApiOperation({
    summary: 'Registrar participación en la elaboración de la matriz',
  })
  @ApiOkResponse({ type: RiskMatrixAssuranceApiResponseDto })
  async registerParticipation(
    @Body() dto: RegisterRiskMatrixParticipationDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<RiskMatrixAssuranceDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Participación registrada correctamente.',
      data: await this.service.registerParticipation(
        req.tenantId,
        req.user.sub,
        dto,
      ),
    };
  }

  @Post('review-triggers')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:risk-assessment:own-company')
  @ApiOperation({
    summary: 'Reportar un cambio que requiere revisar la matriz',
  })
  @ApiOkResponse({ type: RiskMatrixAssuranceApiResponseDto })
  async reportChange(
    @Body() dto: ReportRiskMatrixChangeDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<RiskMatrixAssuranceDto>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Cambio reportado; la matriz quedó pendiente de revisión.',
      data: await this.service.reportChange(req.tenantId, req.user.sub, dto),
    };
  }

  private validateFile(
    file: UploadedRiskMatrixFile | undefined,
  ): asserts file is UploadedRiskMatrixFile {
    if (!file) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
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
