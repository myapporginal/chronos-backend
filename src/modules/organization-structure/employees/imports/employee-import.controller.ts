import {
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  Request,
  UploadedFile,
  UseInterceptors,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { Response } from 'express';
import {
  EmployeeImportService,
  IMPORT_PERMISSION,
} from './employee-import.service';
import { MAX_IMPORT_BYTES } from './employee-import-file';

type ImportUpload = { originalname: string; buffer: Buffer };
const uploadInterceptor = FileInterceptor('file', {
  limits: { fileSize: MAX_IMPORT_BYTES, files: 1, fields: 0 },
});
const fileSchema = {
  schema: {
    type: 'object',
    required: ['file'],
    properties: { file: { type: 'string', format: 'binary' } },
  },
};

@ApiTags('Importación de empleados')
@ApiBearerAuth()
@RequirePermissions(IMPORT_PERMISSION)
@Controller({ path: 'employees/imports', version: '1' })
export class EmployeeImportController {
  constructor(private readonly service: EmployeeImportService) {}

  @Get('capacity')
  @ApiOperation({
    summary: 'Consultar categoría y cupos actuales para importar empleados',
  })
  async capacity(@Request() req: RequestWithUser) {
    return this.service.capacity(this.tenant(req));
  }

  @Get('notifications')
  @ApiOperation({
    summary: 'Consultar notificaciones de importaciones del usuario actual',
  })
  async notifications(@Request() req: RequestWithUser) {
    return this.service.notifications(this.tenant(req), req.user.sub);
  }

  @Post('validate')
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileSchema)
  @ApiOperation({
    summary:
      'Validar formato, contenido y encabezados sin iniciar la importación',
  })
  @UseInterceptors(uploadInterceptor)
  async validate(
    @UploadedFile() file: ImportUpload | undefined,
    @Request() req: RequestWithUser,
  ) {
    this.tenant(req);
    return this.service.validate(this.file(file));
  }

  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileSchema)
  @ApiOperation({
    summary: 'Confirmar un archivo y crear una importación en segundo plano',
  })
  @UseInterceptors(uploadInterceptor)
  async start(
    @UploadedFile() file: ImportUpload | undefined,
    @Request() req: RequestWithUser,
  ) {
    return this.service.start(this.tenant(req), req.user.sub, this.file(file));
  }

  @Get()
  @ApiOperation({
    summary: 'Listar las últimas 100 importaciones vigentes de la empresa',
  })
  async list(@Request() req: RequestWithUser) {
    return this.service.list(this.tenant(req));
  }

  @Get(':id/report')
  @ApiOperation({ summary: 'Descargar el resultado por fila como CSV UTF-8' })
  async report(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() req: RequestWithUser,
    @Res() res: Response,
  ) {
    const content = await this.service.report(this.tenant(req), id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="employee-import-${id}.csv"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(content);
  }

  @Post(':id/read')
  @ApiOperation({ summary: 'Marcar como leída una notificación propia' })
  async read(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() req: RequestWithUser,
  ) {
    return this.service.readNotification(this.tenant(req), req.user.sub, id);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Consultar estado, progreso y contadores de una importación',
  })
  async detail(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Request() req: RequestWithUser,
  ) {
    return this.service.detail(this.tenant(req), id);
  }

  private tenant(req: RequestWithUser): string {
    if (!req.tenantId) throw new UnauthorizedException();
    return req.tenantId;
  }

  private file(file: ImportUpload | undefined): ImportUpload {
    if (!file)
      throw new BadRequestException('Selecciona un archivo CSV o XLSX.');
    return file;
  }
}
