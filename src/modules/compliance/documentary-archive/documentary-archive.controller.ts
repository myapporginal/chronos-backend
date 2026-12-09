import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Put,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ConfigureArchiveDocumentDto,
  SaveArchiveRetentionMatrixDto,
} from './documentary-archive.dto';
import { DocumentaryArchiveService } from './documentary-archive.service';

@Controller({ path: 'compliance/documentary-archive', version: '1' })
@ApiTags('Cumplimiento - Archivo documental')
@ApiBearerAuth()
export class DocumentaryArchiveController {
  constructor(private readonly service: DocumentaryArchiveService) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar el inventario y su cobertura documental',
  })
  async overview(
    @Param('year', ParseIntPipe) year: number,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Archivo documental obtenido correctamente.',
      data: await this.service.overview(companyId, year),
    };
  }

  @Put(':year/retention-matrix')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Crear una nueva versión de la matriz de retención',
  })
  async saveMatrix(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: SaveArchiveRetentionMatrixDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Matriz de retención guardada correctamente.',
      data: await this.service.saveMatrix(
        companyId,
        request.user.sub,
        year,
        dto,
      ),
    };
  }

  @Put(':year/documents/:documentId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Clasificar un documento existente sin volver a cargarlo',
  })
  async configureDocument(
    @Param('year', ParseIntPipe) year: number,
    @Param('documentId', new ParseUUIDPipe({ version: '4' }))
    documentId: string,
    @Body() dto: ConfigureArchiveDocumentDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Documento organizado en el archivo correctamente.',
      data: await this.service.configureDocument(
        companyId,
        request.user.sub,
        year,
        documentId,
        dto,
      ),
    };
  }

  private requireTenant(request: RequestWithUser): string {
    if (!request.tenantId) throw new UnauthorizedException();
    return request.tenantId;
  }
}
