import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApproveResourceAllocationDto,
  UpsertResourceAllocationItemDto,
} from './resource-allocation.dto';
import { ResourceAllocationService } from './resource-allocation.service';

@Controller({ path: 'compliance/resource-allocations', version: '1' })
@ApiTags('Cumplimiento - Asignación de recursos')
@ApiBearerAuth()
export class ResourceAllocationController {
  constructor(private readonly service: ResourceAllocationService) {}

  @Get(':year')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary: 'Consultar la asignación de recursos de una vigencia',
  })
  async overview(
    @Param('year', ParseIntPipe) year: number,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Asignación de recursos obtenida correctamente.',
      data: await this.service.overview(req.tenantId, req.user.sub, year),
    };
  }

  @Put(':year/items/:itemId')
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Crear o actualizar una partida de recursos' })
  async upsertItem(
    @Param('year', ParseIntPipe) year: number,
    @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string,
    @Body() dto: UpsertResourceAllocationItemDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Partida guardada correctamente.',
      data: await this.service.upsertItem(
        req.tenantId,
        req.user.sub,
        year,
        itemId,
        dto,
      ),
    };
  }

  @Delete(':year/items/:itemId')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('save:compliance:own-company')
  @ApiOperation({ summary: 'Retirar una partida de la versión en preparación' })
  async removeItem(
    @Param('year', ParseIntPipe) year: number,
    @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Partida retirada correctamente.',
      data: await this.service.removeItem(
        req.tenantId,
        req.user.sub,
        year,
        itemId,
      ),
    };
  }

  @Post(':year/approve')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('accept:compliance-documents:own-company')
  @ApiOperation({
    summary: 'Aprobar la versión actual con una aceptación trazable',
  })
  async approve(
    @Param('year', ParseIntPipe) year: number,
    @Body() _dto: ApproveResourceAllocationDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<unknown>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Asignación de recursos aprobada correctamente.',
      data: await this.service.approve(req.tenantId, req.user.sub, year),
    };
  }
}
