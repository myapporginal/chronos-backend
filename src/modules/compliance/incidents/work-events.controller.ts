import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import { EvidenceFile } from '@modules/evidence/types/evidence.types';
import {
  Body,
  Controller,
  Delete,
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
import {
  CreateWorkEventDto,
  SubmitWorkEventReportDto,
  UploadWorkEventReportEvidenceDto,
  UpsertOperatingScheduleDto,
} from './dtos/work-event.dto';
import { WorkEventsService } from './work-events.service';
import { UpsertInvestigationTeamDto } from './dtos/investigation-team.dto';
import { WorkEventInvestigationsService } from './work-event-investigations.service';
import { UpsertInvestigationAnalysisDto } from './dtos/investigation-analysis.dto';
import { WorkEventInvestigationAnalysisService } from './work-event-investigation-analysis.service';
import {
  AcceptInvestigationAsRepresentativeDto,
  InvestigationReviewDecision,
  ReopenInvestigationDto,
  ReviewInvestigationDto,
} from './dtos/investigation-workflow.dto';
import { WorkEventInvestigationWorkflowService } from './work-event-investigation-workflow.service';
import {
  LinkInvestigationActionControlDto,
  RecordInvestigationActionFollowUpDto,
  ScheduleInvestigationActionDto,
} from './dtos/investigation-action-tracking.dto';
import { WorkEventInvestigationActionTrackingService } from './work-event-investigation-action-tracking.service';

@Controller({ path: 'compliance/incidents', version: '1' })
@ApiTags('Cumplimiento - Reporte de eventos')
@ApiBearerAuth()
export class WorkEventsController {
  constructor(
    private readonly service: WorkEventsService,
    private readonly investigations: WorkEventInvestigationsService,
    private readonly investigationAnalysis: WorkEventInvestigationAnalysisService,
    private readonly investigationWorkflow: WorkEventInvestigationWorkflowService,
    private readonly actionTracking: WorkEventInvestigationActionTrackingService,
  ) {}

  @Post(':eventId/investigation/actions/:actionId/follow-ups')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:events:own-company')
  @ApiOperation({
    summary: 'Registrar un seguimiento de una medida de investigación',
  })
  async recordActionFollowUp(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Param('actionId', new ParseUUIDPipe({ version: '4' })) actionId: string,
    @Body() dto: RecordInvestigationActionFollowUpDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    await this.actionTracking.recordFollowUp(
      companyId,
      request.user.sub,
      eventId,
      actionId,
      dto,
    );
    return { detail: 'Seguimiento registrado y vínculos actualizados.' };
  }

  @Post(':eventId/investigation/actions/:actionId/control-measure')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:events:own-company')
  @ApiOperation({ summary: 'Vincular una medida con la matriz de riesgos' })
  async linkActionControlMeasure(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Param('actionId', new ParseUUIDPipe({ version: '4' })) actionId: string,
    @Body() dto: LinkInvestigationActionControlDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    await this.actionTracking.linkControlMeasure(
      companyId,
      request.user.sub,
      eventId,
      actionId,
      dto,
    );
    return { detail: 'Medida vinculada con el control de la matriz.' };
  }

  @Post(':eventId/investigation/actions/:actionId/annual-plan')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:events:own-company')
  @ApiOperation({ summary: 'Programar una medida en el plan anual' })
  async scheduleAction(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Param('actionId', new ParseUUIDPipe({ version: '4' })) actionId: string,
    @Body() dto: ScheduleInvestigationActionDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    await this.actionTracking.scheduleInAnnualPlan(
      companyId,
      request.user.sub,
      eventId,
      actionId,
      dto,
    );
    return { detail: 'Medida programada en el plan anual.' };
  }

  @Post(':eventId/investigation/actions/:actionId/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:events:own-company')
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
  @ApiOperation({ summary: 'Cargar evidencia del seguimiento de una medida' })
  async uploadActionEvidence(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Param('actionId', new ParseUUIDPipe({ version: '4' })) actionId: string,
    @UploadedFile() file: EvidenceFile | undefined,
    @Request() request: RequestWithUser,
  ) {
    if (!file) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    }
    const companyId = this.requireTenant(request);
    await this.actionTracking.uploadEvidence(
      companyId,
      request.user.sub,
      eventId,
      actionId,
      file,
    );
    return { detail: 'Evidencia de seguimiento registrada.' };
  }

  @Get('investigation-action-evidence/:evidenceId/download')
  @RequirePermissions('view:events:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOperation({ summary: 'Descargar evidencia de seguimiento' })
  async downloadActionEvidence(
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' }))
    evidenceId: string,
    @Request() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const companyId = this.requireTenant(request);
    const { evidence, content } = await this.actionTracking.downloadEvidence(
      companyId,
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

  @Post(':eventId/investigation/reviews')
  @RequirePermissions('save:events:own-company')
  @ApiOperation({ summary: 'Enviar la investigación a revisión técnica' })
  async submitInvestigationReview(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Expediente congelado y enviado a revisión técnica.',
      data: await this.investigationWorkflow.submit(
        companyId,
        request.user.sub,
        eventId,
      ),
    };
  }

  @Put(':eventId/investigation/reviews/:reviewId')
  @RequirePermissions('save:events:own-company')
  @ApiOperation({ summary: 'Aprobar o devolver la revisión técnica' })
  async reviewInvestigation(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Param('reviewId', new ParseUUIDPipe({ version: '4' })) reviewId: string,
    @Body() dto: ReviewInvestigationDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail:
        dto.decision === InvestigationReviewDecision.APPROVE
          ? 'Revisión técnica aprobada.'
          : 'Expediente devuelto a borrador.',
      data: await this.investigationWorkflow.review(
        companyId,
        request.user.sub,
        eventId,
        reviewId,
        dto,
      ),
    };
  }

  @Post(
    ':eventId/investigation/reviews/:reviewId/acceptances/:acceptanceId/link',
  )
  @RequirePermissions('save:events:own-company')
  @ApiOperation({
    summary: 'Generar un enlace de aceptación de un investigador',
  })
  async createInvestigatorAcceptanceLink(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Param('reviewId', new ParseUUIDPipe({ version: '4' })) reviewId: string,
    @Param('acceptanceId', new ParseUUIDPipe({ version: '4' }))
    acceptanceId: string,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Enlace temporal generado. Cópialo antes de cerrar.',
      data: await this.investigationWorkflow.createParticipantLink(
        companyId,
        request.user.sub,
        eventId,
        reviewId,
        acceptanceId,
      ),
    };
  }

  @Post(':eventId/investigation/reviews/:reviewId/representative-acceptance')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:events:own-company')
  @ApiOperation({ summary: 'Aceptar como representante legal o delegado' })
  async acceptInvestigationAsRepresentative(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Param('reviewId', new ParseUUIDPipe({ version: '4' })) reviewId: string,
    @Body() dto: AcceptInvestigationAsRepresentativeDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Aceptación vinculada a la versión revisada.',
      data: await this.investigationWorkflow.acceptAsRepresentative(
        companyId,
        request.user.sub,
        eventId,
        reviewId,
        dto,
      ),
    };
  }

  @Post(':eventId/investigation/reviews/:reviewId/close')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:events:own-company')
  @ApiOperation({ summary: 'Cerrar la investigación aprobada y aceptada' })
  async closeInvestigation(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Param('reviewId', new ParseUUIDPipe({ version: '4' })) reviewId: string,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Investigación cerrada con snapshot inmutable.',
      data: await this.investigationWorkflow.close(
        companyId,
        request.user.sub,
        eventId,
        reviewId,
      ),
    };
  }

  @Post(':eventId/investigation/reopen')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:events:own-company')
  @ApiOperation({ summary: 'Reabrir una investigación cerrada con motivo' })
  async reopenInvestigation(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Body() dto: ReopenInvestigationDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Investigación reabierta como una nueva revisión del expediente.',
      data: await this.investigationWorkflow.reopen(
        companyId,
        request.user.sub,
        eventId,
        dto.reason,
      ),
    };
  }

  @Get()
  @RequirePermissions('view:events:own-company')
  @ApiOperation({
    summary: 'Consultar eventos, obligaciones y configuración operativa',
  })
  async getOverview(@Request() request: RequestWithUser) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Eventos de trabajo obtenidos correctamente.',
      data: await this.service.getOverview(companyId),
    };
  }

  @Put(':eventId/investigation/analysis')
  @RequirePermissions('save:events:own-company')
  @ApiOperation({ summary: 'Guardar una nueva versión del análisis causal' })
  async saveInvestigationAnalysis(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Body() dto: UpsertInvestigationAnalysisDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Análisis causal guardado correctamente.',
      data: await this.investigationAnalysis.saveAnalysis(
        companyId,
        request.user.sub,
        eventId,
        dto,
      ),
    };
  }

  @Post()
  @RequirePermissions('save:events:own-company')
  @ApiOperation({
    summary: 'Registrar un incidente, accidente o enfermedad laboral',
  })
  async create(
    @Body() dto: CreateWorkEventDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Evento de trabajo registrado correctamente.',
      data: await this.service.createEvent(companyId, request.user.sub, dto),
    };
  }

  @Put(':eventId/investigation/team')
  @RequirePermissions('save:events:own-company')
  @ApiOperation({
    summary: 'Guardar una nueva versión del equipo investigador',
  })
  async saveInvestigationTeam(
    @Param('eventId', new ParseUUIDPipe({ version: '4' })) eventId: string,
    @Body() dto: UpsertInvestigationTeamDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Equipo investigador guardado correctamente.',
      data: await this.investigations.saveTeam(
        companyId,
        request.user.sub,
        eventId,
        dto,
      ),
    };
  }

  @Put('reports/:reportId')
  @RequirePermissions('save:events:own-company')
  @ApiOperation({
    summary: 'Registrar la radicación ante un destinatario obligatorio',
  })
  async submitReport(
    @Param('reportId', new ParseUUIDPipe({ version: '4' })) reportId: string,
    @Body() dto: SubmitWorkEventReportDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Radicación registrada correctamente.',
      data: await this.service.submitReport(
        companyId,
        request.user.sub,
        reportId,
        dto,
      ),
    };
  }

  @Post('reports/:reportId/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:events:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['evidence_type', 'file'],
      properties: {
        evidence_type: {
          type: 'string',
          enum: ['report_form', 'submission_receipt'],
        },
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({
    summary: 'Cargar FURAT/FUREL o soporte privado de radicación',
  })
  async uploadEvidence(
    @Param('reportId', new ParseUUIDPipe({ version: '4' })) reportId: string,
    @Body() dto: UploadWorkEventReportEvidenceDto,
    @UploadedFile() file: EvidenceFile | undefined,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    if (!file) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    }
    return {
      detail: 'Soporte privado cargado correctamente.',
      data: await this.service.uploadReportEvidence(
        companyId,
        request.user.sub,
        reportId,
        dto,
        file,
      ),
    };
  }

  @Get('evidence/:evidenceId/download')
  @RequirePermissions('view:events:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOperation({ summary: 'Descargar un soporte privado del reporte' })
  async downloadEvidence(
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' }))
    evidenceId: string,
    @Request() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const companyId = this.requireTenant(request);
    const { evidence, content } = await this.service.downloadEvidence(
      companyId,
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

  @Put('operating-schedules/company')
  @RequirePermissions('save:events:own-company')
  @ApiOperation({
    summary: 'Configurar el horario operativo predeterminado de la empresa',
  })
  async upsertCompanySchedule(
    @Body() dto: UpsertOperatingScheduleDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Horario operativo de la empresa guardado correctamente.',
      data: await this.service.upsertOperatingSchedule(
        companyId,
        request.user.sub,
        null,
        dto,
      ),
    };
  }

  @Delete('operating-schedules/company')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('save:events:own-company')
  async deleteCompanySchedule(
    @Request() request: RequestWithUser,
  ): Promise<void> {
    await this.service.deleteOperatingSchedule(
      this.requireTenant(request),
      null,
    );
  }

  @Put('operating-schedules/work-centers/:workCenterId')
  @RequirePermissions('save:events:own-company')
  @ApiOperation({
    summary: 'Configurar una excepción de horario para una sede',
  })
  async upsertWorkCenterSchedule(
    @Param('workCenterId', new ParseUUIDPipe({ version: '4' }))
    workCenterId: string,
    @Body() dto: UpsertOperatingScheduleDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Horario operativo de la sede guardado correctamente.',
      data: await this.service.upsertOperatingSchedule(
        companyId,
        request.user.sub,
        workCenterId,
        dto,
      ),
    };
  }

  @Delete('operating-schedules/work-centers/:workCenterId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('save:events:own-company')
  async deleteWorkCenterSchedule(
    @Param('workCenterId', new ParseUUIDPipe({ version: '4' }))
    workCenterId: string,
    @Request() request: RequestWithUser,
  ): Promise<void> {
    await this.service.deleteOperatingSchedule(
      this.requireTenant(request),
      workCenterId,
    );
  }

  private requireTenant(request: RequestWithUser): string {
    if (!request.tenantId) throw new UnauthorizedException();
    return request.tenantId;
  }
}
