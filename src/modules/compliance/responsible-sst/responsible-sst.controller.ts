import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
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
import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { ServicePayload } from '@common/interfaces/api-response.interface';
import * as tenantPermissionsGuard from '@common/guards/tenant-permissions.guard';
import { ParamsIdDto } from '@common/dtos/params-id.dto';
import { PHASE_ONE_STANDARDS } from './phase-one-standards.catalog';
import {
  PhaseOneStandardsApiResponseDto,
  ResponsibleOverviewApiResponseDto,
} from './dtos/responsible-response.dto';
import { UpdateResponsibleDto } from './dtos/update-responsible.dto';
import {
  ResponsibleSstService,
  ResponsibleOverview,
  UploadedEvidenceFile,
} from './responsible-sst.service';
import { EvidenceType } from './types/responsible-sst.types';
import { hasExpectedFileSignature } from './services/evidence-file-signature';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

@Controller({ path: 'compliance', version: '1' })
@ApiTags('Cumplimiento - Responsable SG-SST')
@ApiBearerAuth()
export class ResponsibleSstController {
  constructor(private readonly service: ResponsibleSstService) {}

  @Get('standards/phase-one')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar el catálogo de los siete estándares de la Fase 1',
  })
  @ApiOkResponse({ type: PhaseOneStandardsApiResponseDto })
  findStandards() {
    return {
      detail: 'Estándares de la Fase 1 obtenidos correctamente.',
      data: PHASE_ONE_STANDARDS.map((standard) => ({
        code: standard.code,
        order: standard.order,
        name: standard.name,
        purpose: standard.purpose,
        evidence_summary: standard.evidenceSummary,
      })),
    };
  }

  @Get('responsible-sst')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar la ficha, evidencias y evaluación del responsable SST',
  })
  @ApiOkResponse({ type: ResponsibleOverviewApiResponseDto })
  async findResponsible(
    @Request() req: tenantPermissionsGuard.RequestWithUser,
  ): Promise<ServicePayload<ResponsibleOverview>> {
    if (!req.tenantId) throw new UnauthorizedException();

    return {
      detail: 'Responsable del SG-SST obtenido correctamente.',
      data: await this.service.getOverview(req.tenantId, req.user.sub),
    };
  }

  @Put('responsible-sst')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Crear o actualizar la ficha del responsable SST',
    description:
      'Evalúa requisitos documentales para revisión. No certifica el cumplimiento normativo.',
  })
  @ApiOkResponse({ type: ResponsibleOverviewApiResponseDto })
  async saveResponsible(
    @Body() dto: UpdateResponsibleDto,
    @Request() req: tenantPermissionsGuard.RequestWithUser,
  ): Promise<ServicePayload<ResponsibleOverview>> {
    if (!req.tenantId) throw new UnauthorizedException();

    return {
      detail: 'Ficha del responsable guardada correctamente.',
      data: await this.service.saveProfile(req.tenantId, req.user.sub, dto),
    };
  }

  @Post('responsible-sst/evidence/:type')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_FILE_SIZE_BYTES } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({
    summary: 'Cargar una nueva versión de una evidencia del responsable SST',
    description:
      'Admite PDF, JPG o PNG de máximo 10 MB. Las versiones anteriores se conservan.',
  })
  @ApiOkResponse({ type: ResponsibleOverviewApiResponseDto })
  async uploadEvidence(
    @Param('type', new ParseEnumPipe(EvidenceType)) evidenceType: EvidenceType,
    @UploadedFile() file: UploadedEvidenceFile | undefined,
    @Request() req: tenantPermissionsGuard.RequestWithUser,
  ): Promise<ServicePayload<ResponsibleOverview>> {
    if (!req.tenantId) throw new UnauthorizedException();
    this.validateFile(file);

    return {
      detail: 'Evidencia cargada correctamente.',
      data: await this.service.uploadEvidence(
        req.tenantId,
        req.user.sub,
        evidenceType,
        file,
      ),
    };
  }

  @Get('responsible-sst/evidence/:id/download')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Descargar una evidencia privada de la empresa autenticada',
  })
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOkResponse({
    schema: { type: 'string', format: 'binary' },
    description: 'Contenido binario del archivo privado.',
  })
  async downloadEvidence(
    @Param() params: ParamsIdDto,
    @Request() req: tenantPermissionsGuard.RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    if (!req.tenantId) throw new UnauthorizedException();
    const { evidence, content } = await this.service.downloadEvidence(
      req.tenantId,
      req.user.sub,
      params.id,
    );
    const encodedName = encodeURIComponent(evidence.originalName);

    response.setHeader('Content-Type', evidence.mimeType);
    response.setHeader('Content-Length', content.length.toString());
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="evidence-${evidence.id}"; filename*=UTF-8''${encodedName}`,
    );
    response.send(content);
  }

  private validateFile(
    file: UploadedEvidenceFile | undefined,
  ): asserts file is UploadedEvidenceFile {
    if (!file) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    }
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new ValidationException([
        { field: 'file', message: 'El archivo debe ser PDF, JPG o PNG.' },
      ]);
    }
    if (!hasExpectedFileSignature(file.mimetype, file.buffer)) {
      throw new ValidationException([
        {
          field: 'file',
          message: 'El contenido del archivo no coincide con su formato.',
        },
      ]);
    }
  }
}
