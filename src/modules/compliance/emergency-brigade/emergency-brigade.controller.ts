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
  UpsertBrigadeReadinessDto,
  UpsertEmergencyBrigadeDto,
} from './emergency-brigade.dto';
import {
  EmergencyBrigadeService,
  UploadedEmergencyBrigadeFile,
} from './emergency-brigade.service';

@Controller({ path: 'compliance/emergency-brigade', version: '1' })
@ApiTags('Cumplimiento - Brigada de emergencias')
@ApiBearerAuth()
export class EmergencyBrigadeController {
  constructor(private readonly service: EmergencyBrigadeService) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({ summary: 'Consultar conformación y cobertura de la brigada' })
  overview(
    @Param('year', ParseIntPipe) year: number,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Brigada de emergencias obtenida.',
      this.service.overview(this.tenant(request), request.user.sub, year),
    );
  }

  @Put(':year/versions/:versionId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Crear o actualizar la conformación en preparación',
  })
  version(
    @Param('year', ParseIntPipe) year: number,
    @Param('versionId', new ParseUUIDPipe({ version: '4' })) versionId: string,
    @Body() dto: UpsertEmergencyBrigadeDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.mutation(
      request,
      'Conformación de la brigada guardada.',
      (companyId, userId) =>
        this.service.upsertVersion(companyId, userId, year, versionId, dto),
    );
  }

  @Put(':year/versions/:versionId/readiness')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Vincular las fuentes canónicas de preparación operativa',
  })
  readiness(
    @Param('year', ParseIntPipe) year: number,
    @Param('versionId', new ParseUUIDPipe({ version: '4' })) versionId: string,
    @Body() dto: UpsertBrigadeReadinessDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.mutation(
      request,
      'Preparación operativa actualizada.',
      (companyId, userId) =>
        this.service.upsertReadiness(
          companyId,
          userId,
          year,
          versionId,
          dto.requirements,
        ),
    );
  }

  @Post(':year/versions/:versionId/document')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 20 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Adjuntar el documento de conformación en PDF' })
  document(
    @Param('year', ParseIntPipe) year: number,
    @Param('versionId', new ParseUUIDPipe({ version: '4' })) versionId: string,
    @UploadedFile() file: UploadedEmergencyBrigadeFile | undefined,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    this.validateFile(file);
    return this.payload(
      'Documento de conformación guardado.',
      this.service.uploadDocument(
        this.tenant(request),
        request.user.sub,
        year,
        versionId,
        file,
      ),
    );
  }

  @Post(':year/versions/:versionId/formalize')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Formalizar una fotografía inmutable de la brigada',
  })
  formalize(
    @Param('year', ParseIntPipe) year: number,
    @Param('versionId', new ParseUUIDPipe({ version: '4' })) versionId: string,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Brigada formalizada.',
      this.service.formalize(
        this.tenant(request),
        request.user.sub,
        year,
        versionId,
      ),
    );
  }

  @Get('documents/:evidenceId/download')
  @RequirePermissions('view:compliance:own-company')
  @ApiProduces('application/pdf')
  async download(
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' }))
    evidenceId: string,
    @Request() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const result = await this.service.downloadDocument(
      this.tenant(request),
      request.user.sub,
      evidenceId,
    );
    response.setHeader('Content-Type', result.evidence.mimeType);
    response.setHeader('Content-Length', result.evidence.sizeBytes.toString());
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(result.evidence.originalName)}`,
    );
    response.send(result.content);
  }

  private validateFile(
    file: UploadedEmergencyBrigadeFile | undefined,
  ): asserts file is UploadedEmergencyBrigadeFile {
    if (
      !file ||
      file.mimetype !== 'application/pdf' ||
      !hasExpectedFileSignature(file.mimetype, file.buffer)
    ) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo PDF válido.' },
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

  private mutation(
    request: RequestWithUser,
    detail: string,
    execute: (companyId: string, userId: string) => Promise<unknown>,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      detail,
      execute(this.tenant(request), request.user.sub),
    );
  }
}
