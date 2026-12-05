import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  Patch,
  Post,
  Query,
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
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ParamsIdDto } from '@common/dtos/params-id.dto';
import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import { hasExpectedFileSignature } from '../responsible-sst/services/evidence-file-signature';
import { PayrollOverviewApiResponseDto } from './dtos/payroll-response.dto';
import { UploadPayrollEvidenceDto } from './dtos/upload-payroll-evidence.dto';
import {
  PayrollOverview,
  SocialSecurityPayrollService,
  UploadedPayrollFile,
} from './social-security-payroll.service';
import { PayrollEvidenceType } from './types/payroll.types';
import { UpsertHighRiskPensionPeriodDto } from './dtos/upsert-high-risk-pension-period.dto';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

@Controller({ path: 'compliance/social-security/payrolls', version: '1' })
@ApiTags('Cumplimiento - Planillas de seguridad social')
@ApiBearerAuth()
export class SocialSecurityPayrollController {
  constructor(private readonly service: SocialSecurityPayrollService) {}

  @Get()
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar cobertura documental mensual de planillas',
  })
  @ApiQuery({ name: 'year', required: false, type: Number, example: 2026 })
  @ApiOkResponse({ type: PayrollOverviewApiResponseDto })
  async getOverview(
    @Query('year') year: string | undefined,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<PayrollOverview>> {
    if (!req.tenantId) throw new UnauthorizedException();
    const parsedYear = year === undefined ? undefined : Number(year);

    return {
      detail: 'Planillas de seguridad social obtenidas correctamente.',
      data: await this.service.getOverview(req.tenantId, parsedYear),
    };
  }

  @Post('high-risk-periods')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Registrar una vigencia de pensión especial por alto riesgo',
  })
  @ApiOkResponse({ type: PayrollOverviewApiResponseDto })
  async createHighRiskPeriod(
    @Body() dto: UpsertHighRiskPensionPeriodDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<PayrollOverview>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Vigencia de pensión especial registrada correctamente.',
      data: await this.service.saveHighRiskPeriod(
        req.tenantId,
        req.user.sub,
        dto,
      ),
    };
  }

  @Patch('high-risk-periods/:id')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({
    summary: 'Actualizar o cerrar una vigencia de pensión especial',
  })
  @ApiOkResponse({ type: PayrollOverviewApiResponseDto })
  async updateHighRiskPeriod(
    @Param() params: ParamsIdDto,
    @Body() dto: UpsertHighRiskPensionPeriodDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<PayrollOverview>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Vigencia de pensión especial actualizada correctamente.',
      data: await this.service.saveHighRiskPeriod(
        req.tenantId,
        req.user.sub,
        dto,
        params.id,
      ),
    };
  }

  @Post(':period/evidence/:type')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_FILE_SIZE_BYTES } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        employee_id: {
          type: 'string',
          format: 'uuid',
          description:
            'Obligatorio para soportes individuales de contratistas.',
        },
      },
    },
  })
  @ApiOperation({
    summary: 'Cargar o reemplazar una evidencia mensual privada',
    description:
      'Conserva las versiones anteriores. Admite PDF, JPG o PNG de máximo 10 MB.',
  })
  @ApiParam({
    name: 'period',
    example: '2026-12',
    description: 'Periodo en formato AAAA-MM. No admite meses futuros.',
  })
  @ApiParam({ name: 'type', enum: PayrollEvidenceType })
  @ApiOkResponse({ type: PayrollOverviewApiResponseDto })
  async uploadEvidence(
    @Param('period') period: string,
    @Param('type', new ParseEnumPipe(PayrollEvidenceType))
    evidenceType: PayrollEvidenceType,
    @Body() dto: UploadPayrollEvidenceDto,
    @UploadedFile() file: UploadedPayrollFile | undefined,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<PayrollOverview>> {
    if (!req.tenantId) throw new UnauthorizedException();
    this.validateFile(file);

    return {
      detail: 'Evidencia mensual cargada correctamente.',
      data: await this.service.uploadEvidence(
        req.tenantId,
        req.user.sub,
        period,
        evidenceType,
        dto.employeeId,
        file,
      ),
    };
  }

  @Get('evidence/:id/download')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({ summary: 'Descargar una evidencia mensual privada' })
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOkResponse({
    schema: { type: 'string', format: 'binary' },
    description: 'Contenido binario del archivo privado.',
  })
  async downloadEvidence(
    @Param() params: ParamsIdDto,
    @Request() req: RequestWithUser,
    @Res() response: Response,
  ): Promise<void> {
    if (!req.tenantId) throw new UnauthorizedException();
    const { evidence, content } = await this.service.downloadEvidence(
      req.tenantId,
      req.user.sub,
      params.id,
    );
    const encodedName = encodeURIComponent(evidence.originalName);

    response.setHeader('Content-Type', evidence.mimeType);
    response.setHeader('Content-Length', content.length.toString());
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="payroll-${evidence.id}"; filename*=UTF-8''${encodedName}`,
    );
    response.send(content);
  }

  private validateFile(
    file: UploadedPayrollFile | undefined,
  ): asserts file is UploadedPayrollFile {
    if (!file) {
      throw new ValidationException([
        { field: 'file', message: 'Selecciona un archivo para cargar.' },
      ]);
    }
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new ValidationException([
        { field: 'file', message: 'El archivo debe ser PDF, JPG o PNG.' },
      ]);
    }
    if (!hasExpectedFileSignature(file.mimetype, file.buffer)) {
      throw new ValidationException([
        {
          field: 'file',
          message: 'El contenido del archivo no coincide con su formato.',
        },
      ]);
    }
  }
}
