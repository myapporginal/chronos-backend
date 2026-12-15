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
  CreatePpeDeliveryDto,
  CreatePpeReplacementDto,
  UpsertPpeItemDto,
  UpsertPpeMatrixEntryDto,
} from './ppe.dto';
import { PpeService, UploadedPpeFile } from './ppe.service';

@Controller({ path: 'compliance/ppe', version: '1' })
@ApiTags('Cumplimiento - Elementos de protección personal')
@ApiBearerAuth()
export class PpeController {
  constructor(private readonly service: PpeService) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({ summary: 'Consultar la gestión anual de EPP' })
  overview(
    @Param('year', ParseIntPipe) year: number,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Gestión de EPP obtenida.',
      this.service.overview(this.tenant(request), year),
    );
  }

  @Put(':year/items/:itemId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Crear o actualizar un elemento de protección personal',
  })
  item(
    @Param('year', ParseIntPipe) year: number,
    @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string,
    @Body() dto: UpsertPpeItemDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Elemento de protección guardado.',
      this.service.upsertItem(
        this.tenant(request),
        request.user.sub,
        year,
        itemId,
        dto,
      ),
    );
  }

  @Put(':year/matrix/:entryId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Versionar una asignación de la matriz de EPP' })
  matrix(
    @Param('year', ParseIntPipe) year: number,
    @Param('entryId', new ParseUUIDPipe({ version: '4' })) entryId: string,
    @Body() dto: UpsertPpeMatrixEntryDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Asignación de EPP guardada.',
      this.service.upsertMatrixEntry(
        this.tenant(request),
        request.user.sub,
        year,
        entryId,
        dto,
      ),
    );
  }

  @Put(':year/deliveries/:deliveryId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Registrar una entrega individual de EPP' })
  delivery(
    @Param('year', ParseIntPipe) year: number,
    @Param('deliveryId', new ParseUUIDPipe({ version: '4' }))
    deliveryId: string,
    @Body() dto: CreatePpeDeliveryDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Entrega de EPP registrada.',
      this.service.createDelivery(
        this.tenant(request),
        request.user.sub,
        year,
        deliveryId,
        dto,
      ),
    );
  }

  @Put(':year/replacements/:replacementId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Registrar una reposición trazable de EPP' })
  replacement(
    @Param('year', ParseIntPipe) year: number,
    @Param('replacementId', new ParseUUIDPipe({ version: '4' }))
    replacementId: string,
    @Body() dto: CreatePpeReplacementDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Reposición de EPP registrada.',
      this.service.createReplacement(
        this.tenant(request),
        request.user.sub,
        year,
        replacementId,
        dto,
      ),
    );
  }

  @Post(':year/deliveries/:deliveryId/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Adjuntar el soporte de una entrega de EPP' })
  evidence(
    @Param('year', ParseIntPipe) year: number,
    @Param('deliveryId', new ParseUUIDPipe({ version: '4' }))
    deliveryId: string,
    @UploadedFile() file: UploadedPpeFile | undefined,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    this.validateFile(file);
    return this.payload(
      'Soporte de entrega guardado.',
      this.service.uploadEvidence(
        this.tenant(request),
        request.user.sub,
        year,
        deliveryId,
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
    file: UploadedPpeFile | undefined,
  ): asserts file is UploadedPpeFile {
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
