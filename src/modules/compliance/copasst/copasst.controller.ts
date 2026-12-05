import { PublicRoute } from '@common/decorators/is-public-route.decorator';
import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceFile,
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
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
  CastCopasstBallotDto,
  CopasstEvidenceContext,
  CreateCopasstCommitmentDto,
  CreateCopasstMeetingDto,
  CreateCopasstPeriodDto,
  CreateCopasstReportDto,
  CreateCopasstTrainingDto,
  FollowUpCopasstCommitmentDto,
  FormCopasstDto,
  GenerateCopasstCalendarDto,
  OpenCopasstCallDto,
  RecordCopasstAttendanceDto,
  RecordExternalCopasstResultsDto,
  SaveCopasstMinuteDto,
  SaveCopasstCandidatesDto,
} from './copasst.dto';
import { CopasstService } from './copasst.service';

@Controller({ path: 'compliance/copasst', version: '1' })
@ApiTags('Cumplimiento - COPASST')
@ApiBearerAuth()
export class CopasstController {
  constructor(
    private readonly service: CopasstService,
    private readonly evidenceService: EvidenceService,
  ) {}

  @Get()
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar períodos y proceso electoral del COPASST',
  })
  async overview(@Request() request: RequestWithUser) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Gestión COPASST consultada correctamente.',
      data: await this.service.overview(companyId),
    };
  }

  @Post('periods')
  @RequirePermissions('save:compliance:own-company')
  async create(
    @Body() dto: CreateCopasstPeriodDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Período COPASST creado correctamente.',
      data: await this.service.create(companyId, request.user.sub, dto),
    };
  }

  @Put('periods/:id/call')
  @RequirePermissions('save:compliance:own-company')
  async openCall(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: OpenCopasstCallDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Convocatoria abierta y censo congelado.',
      data: await this.service.openCall(companyId, id, dto),
    };
  }

  @Put('periods/:id/candidates')
  @RequirePermissions('save:compliance:own-company')
  async candidates(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: SaveCopasstCandidatesDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Candidaturas actualizadas correctamente.',
      data: await this.service.saveCandidates(companyId, id, dto),
    };
  }

  @Post('periods/:id/voting/open')
  @RequirePermissions('save:compliance:own-company')
  async openVoting(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Votación abierta. Los enlaces se muestran una sola vez.',
      data: await this.service.startVoting(companyId, id),
    };
  }

  @Post('periods/:id/voting/close')
  @RequirePermissions('save:compliance:own-company')
  async closeVoting(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Escrutinio registrado correctamente.',
      data: await this.service.closeVoting(companyId, id),
    };
  }

  @Put('periods/:id/external-results')
  @RequirePermissions('save:compliance:own-company')
  async externalResults(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: RecordExternalCopasstResultsDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Resultados externos registrados correctamente.',
      data: await this.service.recordExternalResults(companyId, id, dto),
    };
  }

  @Post('periods/:id/formation')
  @RequirePermissions('save:compliance:own-company')
  async form(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FormCopasstDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'COPASST conformado correctamente.',
      data: await this.service.form(companyId, id, dto),
    };
  }

  @Post('periods/:id/meeting-calendar')
  @RequirePermissions('save:compliance:own-company')
  async generateCalendar(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: GenerateCopasstCalendarDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Calendario mensual del COPASST generado correctamente.',
      data: await this.service.generateMeetingCalendar(
        companyId,
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('periods/:id/meetings')
  @RequirePermissions('save:compliance:own-company')
  async createMeeting(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateCopasstMeetingDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Reunión COPASST programada correctamente.',
      data: await this.service.createMeeting(
        companyId,
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Put('meetings/:id/attendance')
  @RequirePermissions('save:compliance:own-company')
  async recordAttendance(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: RecordCopasstAttendanceDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Asistencia y cuórum registrados correctamente.',
      data: await this.service.recordMeetingAttendance(companyId, id, dto),
    };
  }

  @Post('meetings/:id/minutes')
  @RequirePermissions('save:compliance:own-company')
  async saveMinute(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: SaveCopasstMinuteDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Nueva versión del acta guardada correctamente.',
      data: await this.service.saveMeetingMinute(
        companyId,
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('meetings/:id/commitments')
  @RequirePermissions('save:compliance:own-company')
  async createCommitment(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateCopasstCommitmentDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Compromiso COPASST creado correctamente.',
      data: await this.service.createCommitment(
        companyId,
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('commitments/:id/follow-ups')
  @RequirePermissions('save:compliance:own-company')
  async followUpCommitment(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FollowUpCopasstCommitmentDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Seguimiento del compromiso registrado correctamente.',
      data: await this.service.followUpCommitment(
        companyId,
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('periods/:id/trainings')
  @RequirePermissions('save:compliance:own-company')
  async createTraining(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateCopasstTrainingDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Capacitación del COPASST registrada correctamente.',
      data: await this.service.createTraining(
        companyId,
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('periods/:id/reports')
  @RequirePermissions('save:compliance:own-company')
  async createReport(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateCopasstReportDto,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    return {
      detail: 'Informe del COPASST registrado correctamente.',
      data: await this.service.createReport(
        companyId,
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('commitments/:id/evidence')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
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
  async uploadCommitmentEvidence(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @UploadedFile() file: EvidenceFile | undefined,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    const commitment = await this.service.assertCommitment(companyId, id);
    if (!file)
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    return {
      detail: 'Soporte del compromiso cargado correctamente.',
      data: await this.evidenceService.saveDomainEvidence({
        companyId,
        actorId: request.user.sub,
        validityYear: Number(
          commitment.meeting.period.termStartsOn.slice(0, 4),
        ),
        classification: 'copasst_commitment_follow_up',
        sensitivity: EvidenceSensitivity.INTERNAL,
        target: {
          type: EvidenceTargetType.COPASST_COMMITMENT,
          id,
          contextKey: 'follow_up',
        },
        standardCodes: ['ART9-04'],
        file,
      }),
    };
  }

  @Get('commitments/:id/evidence')
  @RequirePermissions('view:compliance:own-company')
  async commitmentEvidence(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    await this.service.assertCommitment(companyId, id);
    return {
      detail: 'Soportes del compromiso consultados correctamente.',
      data: await this.evidenceService.listDomainEvidence(
        companyId,
        EvidenceTargetType.COPASST_COMMITMENT,
        [id],
      ),
    };
  }

  @Get('commitment-evidence/:id/download')
  @RequirePermissions('view:compliance:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  async downloadCommitmentEvidence(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const companyId = this.requireTenant(request);
    const { evidence, content } =
      await this.evidenceService.downloadDomainVersion(
        companyId,
        request.user.sub,
        id,
        EvidenceTargetType.COPASST_COMMITMENT,
      );
    response.setHeader('Content-Type', evidence.mimeType);
    response.setHeader('Content-Length', content.length.toString());
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(evidence.originalName)}`,
    );
    response.send(content);
  }

  @Post('periods/:id/evidence/:context')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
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
  async uploadEvidence(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('context', new ParseEnumPipe(CopasstEvidenceContext))
    context: CopasstEvidenceContext,
    @UploadedFile() file: EvidenceFile | undefined,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    const period = await this.service.assertPeriod(companyId, id);
    if (!file)
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    return {
      detail: 'Soporte COPASST cargado correctamente.',
      data: await this.evidenceService.saveDomainEvidence({
        companyId,
        actorId: request.user.sub,
        validityYear: Number(period.termStartsOn.slice(0, 4)),
        classification: `copasst_${context}`,
        sensitivity: EvidenceSensitivity.INTERNAL,
        target: {
          type: EvidenceTargetType.COPASST_PERIOD,
          id,
          contextKey: context,
        },
        standardCodes: ['ART9-04'],
        file,
      }),
    };
  }

  @Get('periods/:id/evidence')
  @RequirePermissions('view:compliance:own-company')
  async evidence(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    await this.service.assertPeriod(companyId, id);
    return {
      detail: 'Soportes COPASST consultados correctamente.',
      data: await this.evidenceService.listDomainEvidence(
        companyId,
        EvidenceTargetType.COPASST_PERIOD,
        [id],
      ),
    };
  }

  @Get('evidence/:id/download')
  @RequirePermissions('view:compliance:own-company')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  async downloadEvidence(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const companyId = this.requireTenant(request);
    const { evidence, content } =
      await this.evidenceService.downloadDomainVersion(
        companyId,
        request.user.sub,
        id,
        EvidenceTargetType.COPASST_PERIOD,
      );
    response.setHeader('Content-Type', evidence.mimeType);
    response.setHeader('Content-Length', content.length.toString());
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
}

@Controller({ path: 'public/copasst-elections', version: '1' })
@ApiTags('Elección pública COPASST')
export class PublicCopasstElectionController {
  constructor(private readonly service: CopasstService) {}

  @Get(':token')
  @PublicRoute()
  async preview(@Param('token') token: string) {
    return {
      detail: 'Papeleta consultada correctamente.',
      data: await this.service.previewBallot(token),
    };
  }

  @Post(':token/ballots')
  @PublicRoute()
  @HttpCode(HttpStatus.OK)
  async cast(@Param('token') token: string, @Body() dto: CastCopasstBallotDto) {
    return {
      detail: 'Voto registrado. El comprobante no revela la selección.',
      data: await this.service.castBallot(token, dto.candidateIds),
    };
  }
}
