import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import { EvidenceTargetType } from '@modules/evidence/types/evidence.types';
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
  CreateEmergencyPlanDisseminationDto,
  CreateEmergencyPlanReviewDto,
  UpsertEmergencyPlanDto,
} from './emergency-plan.dto';
import {
  EmergencyPlanService,
  UploadedEmergencyPlanFile,
} from './emergency-plan.service';

@Controller({ path: 'compliance/emergency-plan', version: '1' })
@ApiTags('Cumplimiento - Plan de emergencias')
@ApiBearerAuth()
export class EmergencyPlanController {
  constructor(private readonly service: EmergencyPlanService) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar el plan de emergencias y su divulgación',
  })
  overview(
    @Param('year', ParseIntPipe) year: number,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Plan de emergencias obtenido.',
      this.service.overview(this.tenant(request), request.user.sub, year),
    );
  }

  @Put(':year/plans/:planId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Crear o actualizar una versión en preparación' })
  plan(
    @Param('year', ParseIntPipe) year: number,
    @Param('planId', new ParseUUIDPipe({ version: '4' })) planId: string,
    @Body() dto: UpsertEmergencyPlanDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.mutation(
      request,
      'Versión del plan guardada.',
      (companyId, userId) =>
        this.service.upsertPlan(companyId, userId, year, planId, dto),
    );
  }

  @Post(':year/plans/:planId/document')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 20 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Adjuntar el PDF final de la versión del plan' })
  document(
    @Param('year', ParseIntPipe) year: number,
    @Param('planId', new ParseUUIDPipe({ version: '4' })) planId: string,
    @UploadedFile() file: UploadedEmergencyPlanFile | undefined,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    this.validateFile(
      file,
      ['application/pdf'],
      'Selecciona un archivo PDF válido.',
    );
    return this.payload(
      'Documento del plan guardado.',
      this.service.uploadPlanDocument(
        this.tenant(request),
        request.user.sub,
        year,
        planId,
        file,
      ),
    );
  }

  @Post(':year/plans/:planId/publish')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Aprobar y publicar una versión inmutable del plan',
  })
  publish(
    @Param('year', ParseIntPipe) year: number,
    @Param('planId', new ParseUUIDPipe({ version: '4' })) planId: string,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.payload(
      'Plan de emergencias publicado.',
      this.service.publish(
        this.tenant(request),
        request.user.sub,
        year,
        planId,
      ),
    );
  }

  @Put(':year/disseminations/:disseminationId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Registrar una divulgación con asistencia nominal' })
  dissemination(
    @Param('year', ParseIntPipe) year: number,
    @Param('disseminationId', new ParseUUIDPipe({ version: '4' }))
    disseminationId: string,
    @Body() dto: CreateEmergencyPlanDisseminationDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.mutation(
      request,
      'Divulgación registrada.',
      (companyId, userId) =>
        this.service.createDissemination(
          companyId,
          userId,
          year,
          disseminationId,
          dto,
        ),
    );
  }

  @Post(':year/disseminations/:disseminationId/support')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Adjuntar el soporte de una divulgación' })
  support(
    @Param('year', ParseIntPipe) year: number,
    @Param('disseminationId', new ParseUUIDPipe({ version: '4' }))
    disseminationId: string,
    @UploadedFile() file: UploadedEmergencyPlanFile | undefined,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    this.validateFile(
      file,
      ['application/pdf', 'image/jpeg', 'image/png'],
      'Selecciona un archivo PDF, JPG o PNG válido.',
    );
    return this.payload(
      'Soporte de divulgación guardado.',
      this.service.uploadDisseminationSupport(
        this.tenant(request),
        request.user.sub,
        year,
        disseminationId,
        file,
      ),
    );
  }

  @Post(':year/plans/:planId/reviews')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Registrar una revisión sin cambio de versión' })
  review(
    @Param('year', ParseIntPipe) year: number,
    @Param('planId', new ParseUUIDPipe({ version: '4' })) planId: string,
    @Body() dto: CreateEmergencyPlanReviewDto,
    @Request() request: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    return this.mutation(
      request,
      'Revisión del plan registrada.',
      (companyId, userId) =>
        this.service.createReview(companyId, userId, year, planId, dto),
    );
  }

  @Get(':evidenceType/:evidenceId/download')
  @RequirePermissions('view:compliance:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  async download(
    @Param('evidenceType') evidenceType: string,
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' }))
    evidenceId: string,
    @Request() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const targetType = this.downloadTarget(evidenceType);
    const result = await this.service.downloadEvidence(
      this.tenant(request),
      request.user.sub,
      evidenceId,
      targetType,
    );
    this.sendFile(response, result.evidence, result.content);
  }

  private downloadTarget(value: string): EvidenceTargetType {
    if (value === 'documents') return EvidenceTargetType.EMERGENCY_PLAN_VERSION;
    if (value === 'supports')
      return EvidenceTargetType.EMERGENCY_PLAN_DISSEMINATION;
    throw new ValidationException([
      {
        field: 'evidence_type',
        message: 'Selecciona un tipo de evidencia válido.',
      },
    ]);
  }

  private validateFile(
    file: UploadedEmergencyPlanFile | undefined,
    mimeTypes: string[],
    message: string,
  ): asserts file is UploadedEmergencyPlanFile {
    if (
      !file ||
      !mimeTypes.includes(file.mimetype) ||
      !hasExpectedFileSignature(file.mimetype, file.buffer)
    ) {
      throw new ValidationException([{ field: 'file', message }]);
    }
  }

  private sendFile(
    response: Response,
    evidence: { originalName: string; mimeType: string; sizeBytes: number },
    content: Buffer,
  ) {
    response.setHeader('Content-Type', evidence.mimeType);
    response.setHeader('Content-Length', evidence.sizeBytes.toString());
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
