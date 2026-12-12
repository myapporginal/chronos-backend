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
  Put,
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
import { hasExpectedFileSignature } from '../responsible-sst/services/evidence-file-signature';
import {
  MedicalEvaluationHistoryApiResponseDto,
  MedicalEvaluationOverviewApiResponseDto,
} from './dtos/medical-evaluation-response.dto';
import { UpsertMedicalEvaluationDto } from './dtos/upsert-medical-evaluation.dto';
import {
  MedicalEvaluationService,
  UploadedMedicalEvaluationFile,
} from './medical-evaluation.service';
import { resolveMedicalEvaluationAccess } from './services/medical-evaluation-access';

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

@Controller({ path: 'compliance/medical-evaluations', version: '1' })
@ApiTags('Cumplimiento - Evaluaciones médicas ocupacionales')
@ApiBearerAuth()
export class MedicalEvaluationController {
  constructor(private readonly service: MedicalEvaluationService) {}

  @Get()
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary:
      'Consultar seguimiento ocupacional según el nivel de acceso del usuario',
  })
  @ApiOkResponse({ type: MedicalEvaluationOverviewApiResponseDto })
  async getOverview(
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    const accessLevel = resolveMedicalEvaluationAccess(req.user.scopes);
    return {
      detail: 'Seguimiento de evaluaciones médicas obtenido correctamente.',
      data: await this.service.getOverview(
        req.tenantId,
        accessLevel,
        req.user.sub,
      ),
    };
  }

  @Put(':evaluationId')
  @RequirePermissions('save:medical-records:own-company')
  @ApiOperation({
    summary: 'Crear o actualizar un concepto médico ocupacional',
  })
  @ApiOkResponse({ type: MedicalEvaluationOverviewApiResponseDto })
  async upsert(
    @Param('evaluationId', new ParseUUIDPipe({ version: '4' }))
    evaluationId: string,
    @Body() dto: UpsertMedicalEvaluationDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Concepto médico ocupacional guardado correctamente.',
      data: await this.service.upsert(
        req.tenantId,
        req.user.sub,
        evaluationId,
        dto,
      ),
    };
  }

  @Post(':evaluationId/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:medical-records:own-company')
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
    summary: 'Cargar una nueva versión del concepto médico privado',
  })
  @ApiOkResponse({ type: MedicalEvaluationOverviewApiResponseDto })
  async uploadEvidence(
    @Param('evaluationId', new ParseUUIDPipe({ version: '4' }))
    evaluationId: string,
    @UploadedFile() file: UploadedMedicalEvaluationFile | undefined,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    this.validateFile(file);
    return {
      detail: 'Concepto médico privado registrado correctamente.',
      data: await this.service.uploadEvidence(
        req.tenantId,
        req.user.sub,
        evaluationId,
        file,
      ),
    };
  }

  @Get(':evaluationId/history')
  @RequirePermissions('view:medical-records:own-company')
  @ApiOperation({
    summary: 'Consultar el historial privado de cambios del concepto',
  })
  @ApiOkResponse({ type: MedicalEvaluationHistoryApiResponseDto })
  async getHistory(
    @Param('evaluationId', new ParseUUIDPipe({ version: '4' }))
    evaluationId: string,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Historial del concepto obtenido correctamente.',
      data: await this.service.getHistory(
        req.tenantId,
        req.user.sub,
        evaluationId,
      ),
    };
  }

  @Get('evidence/:evidenceId/download')
  @RequirePermissions('view:medical-records:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOperation({ summary: 'Descargar el concepto médico privado' })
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
    file: UploadedMedicalEvaluationFile | undefined,
  ): asserts file is UploadedMedicalEvaluationFile {
    if (!file) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    }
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
