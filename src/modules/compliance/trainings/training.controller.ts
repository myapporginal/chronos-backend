import { PublicRoute } from '@common/decorators/is-public-route.decorator';
import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { ParamsIdDto } from '@common/dtos/params-id.dto';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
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
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  ConfirmPublicAttendanceDto,
  RegisterManualAttendanceDto,
  RegisterTrainingEvaluationDto,
} from './dtos/attendance.dto';
import {
  AttendanceLinkApiResponseDto,
  PublicAttendanceResultApiResponseDto,
  PublicTrainingPreviewApiResponseDto,
  TrainingOverviewApiResponseDto,
} from './dtos/training-response.dto';
import { UpsertTrainingDto } from './dtos/upsert-training.dto';
import { TrainingService } from './training.service';

@Controller({ path: 'compliance/trainings', version: '1' })
@ApiTags('Cumplimiento - Capacitaciones SST')
@ApiBearerAuth()
export class TrainingController {
  constructor(private readonly service: TrainingService) {}

  @Get()
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar programación, asistencia y cobertura de capacitaciones',
  })
  @ApiOkResponse({ type: TrainingOverviewApiResponseDto })
  async getOverview(
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Capacitaciones obtenidas correctamente.',
      data: await this.service.getOverview(req.tenantId),
    };
  }

  @Put(':id')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary:
      'Crear o actualizar una capacitación con sus participantes y riesgos',
  })
  @ApiOkResponse({ type: TrainingOverviewApiResponseDto })
  async upsert(
    @Param() params: ParamsIdDto,
    @Body() dto: UpsertTrainingDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Capacitación guardada correctamente.',
      data: await this.service.upsert(
        req.tenantId,
        req.user.sub,
        params.id,
        dto,
      ),
    };
  }

  @Post(':id/attendance-link')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Generar un nuevo enlace temporal de confirmación',
    description:
      'Revoca el enlace anterior. El token se entrega una sola vez y puede representarse como QR.',
  })
  @ApiCreatedResponse({ type: AttendanceLinkApiResponseDto })
  async createAttendanceLink(
    @Param() params: ParamsIdDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Enlace temporal generado. Guárdalo antes de cerrar.',
      data: await this.service.createAttendanceLink(
        req.tenantId,
        req.user.sub,
        params.id,
      ),
    };
  }

  @Post(':id/attendance/manual')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Registrar manualmente la asistencia de una persona convocada',
  })
  @ApiOkResponse({ type: TrainingOverviewApiResponseDto })
  async registerManual(
    @Param() params: ParamsIdDto,
    @Body() dto: RegisterManualAttendanceDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Asistencia registrada correctamente.',
      data: await this.service.registerManualAttendance(
        req.tenantId,
        req.user.sub,
        params.id,
        dto,
      ),
    };
  }

  @Put(':id/participants/:employeeId/evaluation')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Registrar el resultado de evaluación de una persona asistente',
  })
  @ApiOkResponse({ type: TrainingOverviewApiResponseDto })
  async registerEvaluation(
    @Param('id', new ParseUUIDPipe({ version: '4' })) trainingId: string,
    @Param('employeeId', new ParseUUIDPipe({ version: '4' }))
    employeeId: string,
    @Body() dto: RegisterTrainingEvaluationDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Resultado de evaluación registrado.',
      data: await this.service.registerEvaluation(
        req.tenantId,
        req.user.sub,
        trainingId,
        employeeId,
        dto,
      ),
    };
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Finalizar una capacitación conservando su cobertura real',
  })
  @ApiOkResponse({ type: TrainingOverviewApiResponseDto })
  async complete(
    @Param() params: ParamsIdDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Capacitación finalizada correctamente.',
      data: await this.service.complete(req.tenantId, params.id),
    };
  }
}

@Controller({ path: 'public/training-attendance', version: '1' })
@ApiTags('Asistencia pública a capacitaciones SST')
export class PublicTrainingAttendanceController {
  constructor(private readonly service: TrainingService) {}

  @Get(':token')
  @PublicRoute()
  @ApiOperation({
    summary: 'Consultar la capacitación asociada a un enlace temporal',
  })
  @ApiOkResponse({ type: PublicTrainingPreviewApiResponseDto })
  async preview(
    @Param('token') token: string,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Capacitación consultada correctamente.',
      data: await this.service.previewPublic(token),
    };
  }

  @Post(':token/confirm')
  @PublicRoute()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Confirmar asistencia con documento',
    description:
      'Registra persona, fecha y hora; no constituye una firma electrónica certificada.',
  })
  @ApiOkResponse({ type: PublicAttendanceResultApiResponseDto })
  async confirm(
    @Param('token') token: string,
    @Body() dto: ConfirmPublicAttendanceDto,
  ): Promise<ServicePayload<unknown>> {
    return {
      detail: 'Asistencia procesada correctamente.',
      data: await this.service.confirmPublic(token, dto),
    };
  }
}
