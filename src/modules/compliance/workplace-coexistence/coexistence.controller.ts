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
  CastCoexistenceBallotDto,
  CoexistenceEvidenceContext,
  ConfigureCoexistenceLeadershipDto,
  CreateCoexistenceAggregateReportDto,
  CreateCoexistenceCommitmentDto,
  CreateCoexistenceMeetingDto,
  CreateCoexistencePeriodDto,
  CreateCoexistenceTrainingDto,
  FollowUpCoexistenceCommitmentDto,
  FormCoexistenceCommitteeDto,
  GenerateCoexistenceCalendarDto,
  OpenCoexistenceCallDto,
  RecordCoexistenceAttendanceDto,
  RecordExternalCoexistenceResultsDto,
  SaveCoexistenceMinuteDto,
  SaveCoexistenceCandidatesDto,
} from './coexistence.dto';
import { CoexistenceService } from './coexistence.service';

const VIEW_PERMISSION = 'view:confidential-committees:own-company';
const SAVE_PERMISSION = 'save:confidential-committees:own-company';

@Controller({ path: 'compliance/workplace-coexistence', version: '1' })
@ApiTags('Cumplimiento - Comité de Convivencia Laboral')
@ApiBearerAuth()
export class CoexistenceController {
  constructor(
    private readonly service: CoexistenceService,
    private readonly evidenceService: EvidenceService,
  ) {}

  @Get()
  @RequirePermissions(VIEW_PERMISSION)
  @ApiOperation({
    summary: 'Consultar la conformación de los comités de convivencia',
  })
  async overview(@Request() request: RequestWithUser) {
    return {
      detail: 'Gestión del Comité de Convivencia consultada correctamente.',
      data: await this.service.overview(this.requireTenant(request)),
    };
  }

  @Post('periods')
  @RequirePermissions(SAVE_PERMISSION)
  async create(
    @Body() dto: CreateCoexistencePeriodDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Período del Comité de Convivencia creado correctamente.',
      data: await this.service.create(
        this.requireTenant(request),
        request.user.sub,
        dto,
      ),
    };
  }

  @Put('periods/:id/call')
  @RequirePermissions(SAVE_PERMISSION)
  async openCall(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: OpenCoexistenceCallDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Convocatoria abierta y censo congelado.',
      data: await this.service.openCall(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Put('periods/:id/candidates')
  @RequirePermissions(SAVE_PERMISSION)
  async saveCandidates(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: SaveCoexistenceCandidatesDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Candidaturas elegibles actualizadas correctamente.',
      data: await this.service.saveCandidates(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('periods/:id/voting/open')
  @RequirePermissions(SAVE_PERMISSION)
  async openVoting(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Votación abierta. Los enlaces se muestran una sola vez.',
      data: await this.service.startVoting(this.requireTenant(request), id),
    };
  }

  @Post('periods/:id/voting/close')
  @RequirePermissions(SAVE_PERMISSION)
  async closeVoting(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Escrutinio registrado correctamente.',
      data: await this.service.closeVoting(this.requireTenant(request), id),
    };
  }

  @Put('periods/:id/external-results')
  @RequirePermissions(SAVE_PERMISSION)
  async externalResults(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: RecordExternalCoexistenceResultsDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Resultados externos registrados correctamente.',
      data: await this.service.recordExternalResults(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('periods/:id/formation')
  @RequirePermissions(SAVE_PERMISSION)
  async form(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FormCoexistenceCommitteeDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Comité de Convivencia conformado correctamente.',
      data: await this.service.form(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Put('periods/:id/leadership')
  @RequirePermissions(SAVE_PERMISSION)
  async configureLeadership(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: ConfigureCoexistenceLeadershipDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Gobierno y reglamento del comité actualizados.',
      data: await this.service.configureLeadership(
        this.requireTenant(request),
        id,
        dto,
      ),
    };
  }

  @Post('periods/:id/meeting-calendar')
  @RequirePermissions(SAVE_PERMISSION)
  async generateCalendar(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: GenerateCoexistenceCalendarDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Calendario mensual generado correctamente.',
      data: await this.service.generateMeetingCalendar(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('periods/:id/meetings')
  @RequirePermissions(SAVE_PERMISSION)
  async createMeeting(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateCoexistenceMeetingDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Activación extraordinaria registrada sin datos del caso.',
      data: await this.service.createMeeting(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Put('meetings/:id/attendance')
  @RequirePermissions(SAVE_PERMISSION)
  async attendance(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: RecordCoexistenceAttendanceDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Asistencia y cuórum registrados correctamente.',
      data: await this.service.recordMeetingAttendance(
        this.requireTenant(request),
        id,
        dto,
      ),
    };
  }

  @Post('meetings/:id/minutes')
  @RequirePermissions(SAVE_PERMISSION)
  async saveMinute(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: SaveCoexistenceMinuteDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Acta operativa confidencial guardada correctamente.',
      data: await this.service.saveMeetingMinute(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('meetings/:id/commitments')
  @RequirePermissions(SAVE_PERMISSION)
  async createCommitment(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateCoexistenceCommitmentDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Compromiso institucional registrado correctamente.',
      data: await this.service.createCommitment(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('commitments/:id/follow-ups')
  @RequirePermissions(SAVE_PERMISSION)
  async followUpCommitment(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FollowUpCoexistenceCommitmentDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Seguimiento institucional registrado correctamente.',
      data: await this.service.followUpCommitment(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('periods/:id/trainings')
  @RequirePermissions(SAVE_PERMISSION)
  async createTraining(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateCoexistenceTrainingDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Capacitación del comité registrada correctamente.',
      data: await this.service.createTraining(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('periods/:id/reports')
  @RequirePermissions(SAVE_PERMISSION)
  async createReport(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateCoexistenceAggregateReportDto,
    @Request() request: RequestWithUser,
  ) {
    return {
      detail: 'Informe agregado registrado correctamente.',
      data: await this.service.createAggregateReport(
        this.requireTenant(request),
        request.user.sub,
        id,
        dto,
      ),
    };
  }

  @Post('periods/:id/evidence/:context')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(SAVE_PERMISSION)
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
    @Param('context', new ParseEnumPipe(CoexistenceEvidenceContext))
    context: CoexistenceEvidenceContext,
    @UploadedFile() file: EvidenceFile | undefined,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    const period = await this.service.assertPeriod(companyId, id);
    if (!file) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    }
    return {
      detail: 'Soporte confidencial del comité cargado correctamente.',
      data: await this.evidenceService.saveDomainEvidence({
        companyId,
        actorId: request.user.sub,
        validityYear: Number(period.termStartsOn.slice(0, 4)),
        classification: `coexistence_${context}`,
        sensitivity: EvidenceSensitivity.RESTRICTED,
        target: {
          type: EvidenceTargetType.COEXISTENCE_PERIOD,
          id,
          contextKey: context,
        },
        standardCodes: ['ART9-05'],
        file,
      }),
    };
  }

  @Get('periods/:id/evidence')
  @RequirePermissions(VIEW_PERMISSION)
  async evidence(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() request: RequestWithUser,
  ) {
    const companyId = this.requireTenant(request);
    await this.service.assertPeriod(companyId, id);
    return {
      detail: 'Soportes confidenciales consultados correctamente.',
      data: await this.evidenceService.listDomainEvidence(
        companyId,
        EvidenceTargetType.COEXISTENCE_PERIOD,
        [id],
      ),
    };
  }

  @Get('evidence/:id/download')
  @RequirePermissions(VIEW_PERMISSION)
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  async downloadEvidence(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() request: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    const { evidence, content } =
      await this.evidenceService.downloadDomainVersion(
        this.requireTenant(request),
        request.user.sub,
        id,
        EvidenceTargetType.COEXISTENCE_PERIOD,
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

  private requireTenant(request: RequestWithUser): string {
    if (!request.tenantId) throw new UnauthorizedException();
    return request.tenantId;
  }
}

@Controller({ path: 'public/workplace-coexistence-elections', version: '1' })
@ApiTags('Elección pública del Comité de Convivencia')
export class PublicCoexistenceElectionController {
  constructor(private readonly service: CoexistenceService) {}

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
  async cast(
    @Param('token') token: string,
    @Body() dto: CastCoexistenceBallotDto,
  ) {
    return {
      detail: 'Voto registrado. El comprobante no revela la selección.',
      data: await this.service.castBallot(token, dto.candidateIds),
    };
  }
}
