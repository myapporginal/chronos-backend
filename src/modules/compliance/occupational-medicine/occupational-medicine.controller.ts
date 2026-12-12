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
import { UpsertOccupationalMedicineActivityDto } from './occupational-medicine.dto';
import {
  OccupationalMedicineService,
  UploadedOccupationalMedicineFile,
} from './occupational-medicine.service';

@Controller({ path: 'compliance/occupational-medicine', version: '1' })
@ApiTags('Cumplimiento - Medicina del trabajo y promoción de la salud')
@ApiBearerAuth()
export class OccupationalMedicineController {
  constructor(private readonly service: OccupationalMedicineService) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar la ruta anual de actividades colectivas',
  })
  overview(
    @Param('year', ParseIntPipe) year: number,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Actividades de medicina del trabajo obtenidas.',
      this.service.overview(this.tenant(request), year),
    );
  }

  @Put(':year/activities/:activityId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Crear o actualizar una actividad colectiva' })
  upsert(
    @Param('year', ParseIntPipe) year: number,
    @Param('activityId', new ParseUUIDPipe({ version: '4' }))
    activityId: string,
    @Body() dto: UpsertOccupationalMedicineActivityDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Actividad guardada.',
      this.service.upsert(
        this.tenant(request),
        request.user.sub,
        year,
        activityId,
        dto,
      ),
    );
  }

  @Post(':year/activities/:activityId/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Adjuntar soporte de ejecución de una actividad' })
  evidence(
    @Param('year', ParseIntPipe) year: number,
    @Param('activityId', new ParseUUIDPipe({ version: '4' }))
    activityId: string,
    @UploadedFile() file: UploadedOccupationalMedicineFile | undefined,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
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
    return this.payload(
      'Soporte de ejecución guardado.',
      this.service.uploadEvidence(
        this.tenant(request),
        request.user.sub,
        year,
        activityId,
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
