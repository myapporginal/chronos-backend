import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import type { EvidenceFile } from '@modules/evidence/types/evidence.types';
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
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { MAX_EVIDENCE_FILE_SIZE_BYTES } from '@modules/evidence/services/evidence-file-policy';
import {
  ConfirmPolicyPublicationDto,
  CreatePolicyDisseminationDto,
  ReviewSstPolicyDto,
  SaveSstPolicyDraftDto,
} from './sst-policy.dto';
import { SstPolicyService } from './sst-policy.service';

@Controller({ path: 'compliance/sst-policy', version: '1' })
@ApiTags('Cumplimiento - Política SST')
@ApiBearerAuth()
export class SstPolicyController {
  constructor(private readonly service: SstPolicyService) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({ summary: 'Consultar la política SST y su divulgación' })
  async overview(
    @Param('year', ParseIntPipe) year: number,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Política SST obtenida correctamente.',
      data: await this.service.overview(
        this.tenant(request),
        request.user.sub,
        year,
      ),
    };
  }

  @Put(':year/draft')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Crear o actualizar la versión en preparación' })
  async saveDraft(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: SaveSstPolicyDraftDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Borrador de política guardado correctamente.',
      data: await this.service.saveDraft(
        this.tenant(request),
        request.user.sub,
        year,
        dto,
      ),
    };
  }

  @Post(':year/signed-document')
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
  @ApiOperation({ summary: 'Adjuntar el PDF final fechado y firmado' })
  async uploadSignedDocument(
    @Param('year', ParseIntPipe) year: number,
    @UploadedFile() file: EvidenceFile | undefined,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'PDF firmado adjuntado correctamente.',
      data: await this.service.uploadSignedDocument(
        this.tenant(request),
        request.user.sub,
        year,
        this.file(file),
      ),
    };
  }

  @Post(':year/publish')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('accept:compliance-documents:own-company')
  @ApiOperation({ summary: 'Aceptar y publicar la versión firmada' })
  async publish(
    @Param('year', ParseIntPipe) year: number,
    @Body() _dto: ConfirmPolicyPublicationDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Política publicada correctamente.',
      data: await this.service.publish(
        this.tenant(request),
        request.user.sub,
        year,
      ),
    };
  }

  @Post(':year/disseminations')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Registrar una campaña de divulgación' })
  async createDissemination(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: CreatePolicyDisseminationDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Divulgación registrada correctamente.',
      data: await this.service.createDissemination(
        this.tenant(request),
        request.user.sub,
        year,
        dto,
      ),
    };
  }

  @Post(':year/disseminations/:disseminationId/support')
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_EVIDENCE_FILE_SIZE_BYTES },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Adjuntar soporte a una divulgación' })
  async uploadDisseminationSupport(
    @Param('year', ParseIntPipe) year: number,
    @Param('disseminationId', new ParseUUIDPipe({ version: '4' }))
    disseminationId: string,
    @UploadedFile() file: EvidenceFile | undefined,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Soporte de divulgación adjuntado correctamente.',
      data: await this.service.uploadDisseminationSupport(
        this.tenant(request),
        request.user.sub,
        year,
        disseminationId,
        this.file(file),
      ),
    };
  }

  @Post(':year/review')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Registrar la revisión anual de la política' })
  async review(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: ReviewSstPolicyDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Revisión anual registrada correctamente.',
      data: await this.service.review(
        this.tenant(request),
        request.user.sub,
        year,
        dto,
      ),
    };
  }

  @Get('evidence/:versionId/download')
  @RequirePermissions('view:compliance:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOperation({ summary: 'Descargar una evidencia de la política' })
  async download(
    @Param('versionId', new ParseUUIDPipe({ version: '4' })) versionId: string,
    @Request() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const { evidence, content } = await this.service.downloadEvidence(
      this.tenant(request),
      request.user.sub,
      versionId,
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

  private tenant(request: RequestWithUser): string {
    if (!request.tenantId) throw new UnauthorizedException();
    return request.tenantId;
  }

  private file(file: EvidenceFile | undefined): EvidenceFile {
    if (!file) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    }
    return file;
  }
}
