import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { ParamsIdDto } from '@common/dtos/params-id.dto';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import type { ServicePayload } from '@common/interfaces/api-response.interface';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SaveRoleDto } from './dtos/save-role.dto';
import {
  PermissionResponse,
  RoleResponse,
  RolesService,
} from './roles.service';

@ApiTags('Roles y permisos')
@ApiBearerAuth()
@Controller({ path: 'access-control', version: '1' })
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get('permissions')
  @RequirePermissions('view:roles:own-company')
  @ApiOperation({
    summary: 'Listar el catálogo de permisos disponible para la empresa',
  })
  async permissions(
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<PermissionResponse[]>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return { data: await this.rolesService.listPermissions(req.tenantId) };
  }

  @Get('roles')
  @RequirePermissions('view:roles:own-company')
  @ApiOperation({ summary: 'Listar roles y permisos efectivos de la empresa' })
  async roles(
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<RoleResponse[]>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return { data: await this.rolesService.listRoles(req.tenantId) };
  }

  @Put('roles/:id')
  @RequirePermissions('save:roles:own-company')
  @ApiOperation({ summary: 'Crear o actualizar un rol propio de la empresa' })
  async save(
    @Param() params: ParamsIdDto,
    @Body() dto: SaveRoleDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<RoleResponse>> {
    if (!req.tenantId) throw new UnauthorizedException();
    return {
      detail: 'Rol guardado correctamente.',
      data: await this.rolesService.save(params.id, dto, req.tenantId),
    };
  }

  @Delete('roles/:id')
  @RequirePermissions('save:roles:own-company')
  @ApiOperation({
    summary: 'Eliminar un rol propio de la empresa sin usuarios asignados',
  })
  async delete(
    @Param() params: ParamsIdDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<null>> {
    if (!req.tenantId) throw new UnauthorizedException();
    await this.rolesService.delete(params.id, req.tenantId);
    return { detail: 'Rol eliminado correctamente.', data: null };
  }
}
