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
import { hasExpectedFileSignature } from '../responsible-sst/services/evidence-file-signature';
import type { UploadedMedicalEvaluationFile } from '../medical-evaluations/medical-evaluation.service';
import {
  UpdateMedicalRestrictionActionDto,
  UpsertMedicalRestrictionDto,
} from './medical-restriction.dto';
import { MedicalRestrictionService } from './medical-restriction.service';
import { resolveMedicalRestrictionAccess } from './services/medical-restriction-policy';

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

@Controller({ path: 'compliance/medical-restrictions', version: '1' })
@ApiTags('Cumplimiento - Restricciones y recomendaciones médicas')
@ApiBearerAuth()
export class MedicalRestrictionController {
  constructor(private readonly service: MedicalRestrictionService) {}

  @Get()
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar seguimiento según el nivel de acceso sensible',
  })
  async overview(
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Seguimiento de recomendaciones obtenido correctamente.',
      data: await this.service.getOverview(
        req.tenantId,
        req.user.sub,
        resolveMedicalRestrictionAccess(req.user.scopes),
      ),
    };
  }

  @Put(':restrictionId')
  @RequirePermissions('save:medical-records:own-company')
  @ApiOperation({
    summary: 'Registrar la indicación protegida y su instrucción mínima',
  })
  async upsertClinical(
    @Param('restrictionId', new ParseUUIDPipe({ version: '4' }))
    restrictionId: string,
    @Body() dto: UpsertMedicalRestrictionDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Recomendación médica registrada correctamente.',
      data: await this.service.upsertClinical(
        req.tenantId,
        req.user.sub,
        restrictionId,
        dto,
      ),
    };
  }

  @Put(':restrictionId/action')
  @RequirePermissions('save:medical-actions:own-company')
  @ApiOperation({
    summary: 'Actualizar únicamente la actuación empresarial necesaria',
  })
  async updateAction(
    @Param('restrictionId', new ParseUUIDPipe({ version: '4' }))
    restrictionId: string,
    @Body() dto: UpdateMedicalRestrictionActionDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    const accessLevel = resolveMedicalRestrictionAccess(req.user.scopes);
    return {
      detail: 'Actuación empresarial actualizada correctamente.',
      data: await this.service.updateAction(
        req.tenantId,
        req.user.sub,
        restrictionId,
        dto,
        accessLevel,
      ),
    };
  }

  @Get(':restrictionId/history')
  @RequirePermissions('view:medical-records:own-company')
  @ApiOperation({
    summary: 'Consultar el historial clínico protegido del seguimiento',
  })
  async history(
    @Param('restrictionId', new ParseUUIDPipe({ version: '4' }))
    restrictionId: string,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Historial obtenido correctamente.',
      data: await this.service.getHistory(
        req.tenantId,
        req.user.sub,
        restrictionId,
      ),
    };
  }

  @Post(':restrictionId/evidence')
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
  @ApiOperation({ summary: 'Cargar una constancia médica privada' })
  async uploadEvidence(
    @Param('restrictionId', new ParseUUIDPipe({ version: '4' }))
    restrictionId: string,
    @UploadedFile() file: UploadedMedicalEvaluationFile | undefined,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    this.validateFile(file);
    return {
      detail: 'Constancia privada cargada correctamente.',
      data: await this.service.uploadEvidence(
        req.tenantId,
        req.user.sub,
        restrictionId,
        file,
      ),
    };
  }

  @Get('evidence/:evidenceId/download')
  @RequirePermissions('view:medical-records:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOperation({ summary: 'Descargar una constancia médica privada' })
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
        { field: 'file', message: 'Selecciona una constancia para cargar.' },
      ]);
    }
    if (
      !ALLOWED_MIME_TYPES.includes(file.mimetype) ||
      !hasExpectedFileSignature(file.mimetype, file.buffer)
    ) {
      throw new ValidationException([
        {
          field: 'file',
          message: 'La constancia debe ser un PDF, JPG o PNG válido.',
        },
      ]);
    }
  }
}
