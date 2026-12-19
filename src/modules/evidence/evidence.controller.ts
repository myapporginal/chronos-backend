import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { ARTICLE_NINE_STANDARDS } from '@modules/compliance/standards/article-nine-standards.catalog';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import {
  CreateStandardEvidenceDto,
  UpdateEvidenceVigencyDto,
} from './dtos/evidence.dto';
import { EvidenceService } from './evidence.service';
import { allowedEvidenceTargetTypes } from './services/evidence-access-policy';
import { MAX_EVIDENCE_FILE_SIZE_BYTES } from './services/evidence-file-policy';
import {
  EvidenceFile,
  EvidenceTargetType,
  EvidenceVersionView,
} from './types/evidence.types';

@Controller({ path: 'compliance/evidence', version: '1' })
@ApiTags('Cumplimiento - Evidencias')
@ApiBearerAuth()
export class EvidenceController {
  constructor(private readonly evidenceService: EvidenceService) {}

  @Get('standards/:standardCode')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({ summary: 'Listar documentos y versiones de un estándar' })
  async listStandard(
    @Param('standardCode') standardCode: string,
    @Query('year') rawYear: string | undefined,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    this.requireStandard(standardCode);
    const year = this.parseYear(rawYear);
    const evidence = await this.evidenceService.listStandardEvidence(
      companyId,
      standardCode,
      year,
      this.allowedTargetTypes(request),
    );
    return {
      detail: 'Evidencias del estándar obtenidas correctamente.',
      data: evidence.map((item) => this.toResponse(item)),
    };
  }

  @Post('standards/:standardCode')
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_EVIDENCE_FILE_SIZE_BYTES },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['year', 'classification', 'file'],
      properties: {
        year: { type: 'integer', example: 2026 },
        classification: { type: 'string', example: 'assignment_document' },
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Adjuntar un documento nuevo a un estándar' })
  async createStandard(
    @Param('standardCode') standardCode: string,
    @Body() dto: CreateStandardEvidenceDto,
    @UploadedFile() file: EvidenceFile | undefined,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    this.requireStandard(standardCode);
    if (standardCode === 'ART9-05') {
      throw new ValidationException([
        {
          field: 'standard_code',
          message:
            'Los soportes del Comité de Convivencia se cargan únicamente desde su módulo confidencial.',
        },
      ]);
    }
    const result = await this.evidenceService.createStandardEvidence({
      companyId,
      actorId: request.user.sub,
      standardCode,
      validityYear: dto.year,
      classification: dto.classification,
      file: this.requireFile(file),
    });
    return {
      detail: 'Documento adjuntado correctamente.',
      data: this.toResponse(result),
    };
  }

  @Post('documents/:documentId/versions')
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_EVIDENCE_FILE_SIZE_BYTES },
    }),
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
    summary: 'Crear una versión sin sobrescribir el archivo anterior',
  })
  async addVersion(
    @Param('documentId', new ParseUUIDPipe({ version: '4' }))
    documentId: string,
    @UploadedFile() file: EvidenceFile | undefined,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    const result = await this.evidenceService.addDocumentVersion(
      companyId,
      request.user.sub,
      documentId,
      this.requireFile(file),
    );
    return {
      detail: 'Nueva versión cargada correctamente.',
      data: this.toResponse(result),
    };
  }

  @Patch('documents/:documentId/vigency')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary:
      'Configurar la vigencia o revisión administrativa de una evidencia',
  })
  async updateVigency(
    @Param('documentId', new ParseUUIDPipe({ version: '4' }))
    documentId: string,
    @Body() dto: UpdateEvidenceVigencyDto,
    @Request() request: RequestWithUser,
  ) {
    const data = await this.evidenceService.updateDocumentVigency({
      companyId: this.requireTenant(request),
      actorId: request.user.sub,
      documentId,
      allowedTargetTypes: this.allowedTargetTypes(request),
      validFrom: dto.validFrom ?? null,
      validUntil: dto.validUntil ?? null,
      reviewDueOn: dto.reviewDueOn ?? null,
      validitySource: dto.validitySource ?? null,
      warningDays: dto.warningDays,
    });
    return {
      detail: 'Vigencia de la evidencia actualizada correctamente.',
      data: this.toVigencyResponse(data),
    };
  }

  @Get('versions/:versionId/download')
  @RequirePermissions('view:compliance:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOperation({ summary: 'Descargar una versión privada autorizada' })
  async download(
    @Param('versionId', new ParseUUIDPipe({ version: '4' })) versionId: string,
    @Request() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const companyId = this.requireTenant(request);
    const { evidence, content } =
      await this.evidenceService.downloadStandardVersion(
        companyId,
        request.user.sub,
        versionId,
        this.allowedTargetTypes(request),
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

  private requireTenant(request: RequestWithUser): string {
    if (!request.tenantId) throw new UnauthorizedException();
    return request.tenantId;
  }

  private requireStandard(standardCode: string): void {
    if (
      !ARTICLE_NINE_STANDARDS.some((standard) => standard.code === standardCode)
    ) {
      throw new ValidationException([
        {
          field: 'standard_code',
          message: 'Selecciona un estándar válido del Artículo 9.',
        },
      ]);
    }
  }

  private parseYear(rawYear?: string): number {
    const year = rawYear ? Number(rawYear) : new Date().getFullYear();
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new ValidationException([
        { field: 'year', message: 'Selecciona una vigencia válida.' },
      ]);
    }
    return year;
  }

  private requireFile(file: EvidenceFile | undefined): EvidenceFile {
    if (!file) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    }
    return file;
  }

  private allowedTargetTypes(request: RequestWithUser): EvidenceTargetType[] {
    return allowedEvidenceTargetTypes(request.user.scopes ?? []);
  }

  private toResponse(item: EvidenceVersionView) {
    return {
      id: item.id,
      document_id: item.documentId,
      standard_codes: item.standardCodes,
      source: item.targetType,
      can_add_version: item.targetType === EvidenceTargetType.STANDARD,
      classification: item.classification,
      sensitivity: item.sensitivity,
      validity_year: item.validityYear,
      original_name: item.originalName,
      mime_type: item.mimeType,
      size_bytes: item.sizeBytes,
      content_hash: item.contentHash,
      version: item.version,
      is_current: item.isCurrent,
      uploaded_by: item.uploadedBy,
      uploaded_by_name: item.uploadedByName ?? null,
      uploaded_at: item.uploadedAt,
      ...this.toVigencyResponse(item),
    };
  }

  private toVigencyResponse(
    item: Pick<
      EvidenceVersionView,
      | 'validFrom'
      | 'validUntil'
      | 'reviewDueOn'
      | 'validitySource'
      | 'warningDays'
      | 'vigency'
    >,
  ) {
    return {
      valid_from: item.validFrom,
      valid_until: item.validUntil,
      review_due_on: item.reviewDueOn,
      validity_source: item.validitySource,
      warning_days: item.warningDays,
      vigency: {
        state: item.vigency.state,
        kind: item.vigency.kind,
        due_on: item.vigency.dueOn,
        days_remaining: item.vigency.daysRemaining,
      },
    };
  }
}
