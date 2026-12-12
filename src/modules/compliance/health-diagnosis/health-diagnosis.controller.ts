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
  ReopenHealthDiagnosisDto,
  SaveHealthDiagnosisReportDto,
  SaveHealthDiagnosisSetupDto,
} from './health-diagnosis.dto';
import {
  HealthDiagnosisService,
  UploadedHealthDiagnosisFile,
} from './health-diagnosis.service';

@Controller({ path: 'compliance/health-diagnoses', version: '1' })
@ApiTags('Cumplimiento - Perfil sociodemográfico y diagnóstico de salud')
@ApiBearerAuth()
export class HealthDiagnosisController {
  constructor(private readonly service: HealthDiagnosisService) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar el perfil protegido y diagnóstico anual',
  })
  overview(
    @Param('year', ParseIntPipe) year: number,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Perfil y diagnóstico obtenidos.',
      this.service.overview(this.tenant(request), year),
    );
  }

  @Put(':year/setup')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Definir la fecha de corte del perfil' })
  setup(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: SaveHealthDiagnosisSetupDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Fecha de corte guardada.',
      this.service.saveSetup(this.tenant(request), request.user.sub, year, dto),
    );
  }

  @Put(':year/report')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Guardar el diagnóstico agregado del prestador' })
  report(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: SaveHealthDiagnosisReportDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Diagnóstico consolidado guardado.',
      this.service.saveReport(
        this.tenant(request),
        request.user.sub,
        year,
        dto,
      ),
    );
  }

  @Post(':year/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Cargar el diagnóstico agregado en PDF privado' })
  evidence(
    @Param('year', ParseIntPipe) year: number,
    @UploadedFile() file: UploadedHealthDiagnosisFile | undefined,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (
      !file ||
      file.mimetype !== 'application/pdf' ||
      !hasExpectedFileSignature(file.mimetype, file.buffer)
    ) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo PDF válido.' },
      ]);
    }
    return this.payload(
      'Documento privado cargado.',
      this.service.uploadEvidence(
        this.tenant(request),
        request.user.sub,
        year,
        file,
      ),
    );
  }

  @Post(':year/close')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Cerrar una revisión con snapshot protegido' })
  close(
    @Param('year', ParseIntPipe) year: number,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Diagnóstico listo para revisión.',
      this.service.close(this.tenant(request), request.user.sub, year),
    );
  }

  @Post(':year/reopen')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Abrir una nueva revisión de corrección' })
  reopen(
    @Param('year', ParseIntPipe) year: number,
    @Body() dto: ReopenHealthDiagnosisDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Corrección abierta.',
      this.service.reopen(this.tenant(request), request.user.sub, year, dto),
    );
  }

  @Get('evidence/:evidenceId/download')
  @RequirePermissions('save:compliance:own-company')
  @ApiProduces('application/pdf')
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
    response.setHeader('Content-Type', 'application/pdf');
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

  private async payload(
    detail: string,
    value: Promise<unknown>,
  ): Promise<ServicePayload<unknown>> {
    return { detail, data: await value };
  }
}
