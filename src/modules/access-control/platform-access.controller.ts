import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { PlatformOnly } from '@common/decorators/platform-only.decorator';
import { ParamsIdDto } from '@common/dtos/params-id.dto';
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
import { SaveRoleDto } from './roles/dtos/save-role.dto';
import {
  PermissionResponse,
  RoleResponse,
  RolesService,
} from './roles/roles.service';
import { SavePlatformUserDto } from './users/dtos/save-platform-user.dto';
import {
  PlatformUserOptionsResponse,
  PlatformUserResponse,
  PlatformUsersService,
} from './users/platform-users.service';

export const PLATFORM_PERMISSIONS = {
  viewRoles: 'view:roles:global',
  saveRoles: 'save:roles:global',
  viewUsers: 'show:users:global',
  saveUsers: 'save:users:global',
} as const;

@ApiTags('Administración de plataforma')
@ApiBearerAuth()
@PlatformOnly()
@Controller({ path: 'admin/access-control', version: '1' })
export class PlatformAccessController {
  constructor(
    private readonly rolesService: RolesService,
    private readonly usersService: PlatformUsersService,
  ) {}

  @Get('permissions')
  @RequirePermissions(PLATFORM_PERMISSIONS.viewRoles)
  @ApiOperation({ summary: 'Listar permisos globales de la aplicación' })
  async permissions(): Promise<ServicePayload<PermissionResponse[]>> {
    return { data: await this.rolesService.listGlobalPermissions() };
  }

  @Get('roles')
  @RequirePermissions(PLATFORM_PERMISSIONS.viewRoles)
  @ApiOperation({ summary: 'Listar roles globales de la aplicación' })
  async roles(): Promise<ServicePayload<RoleResponse[]>> {
    return { data: await this.rolesService.listGlobalRoles() };
  }

  @Put('roles/:id')
  @RequirePermissions(PLATFORM_PERMISSIONS.saveRoles)
  @ApiOperation({ summary: 'Crear o actualizar un rol global' })
  async saveRole(
    @Param() params: ParamsIdDto,
    @Body() dto: SaveRoleDto,
  ): Promise<ServicePayload<RoleResponse>> {
    return {
      detail: 'Rol global guardado correctamente.',
      data: await this.rolesService.saveGlobal(params.id, dto),
    };
  }

  @Delete('roles/:id')
  @RequirePermissions(PLATFORM_PERMISSIONS.saveRoles)
  @ApiOperation({ summary: 'Eliminar un rol global sin usuarios asignados' })
  async deleteRole(
    @Param() params: ParamsIdDto,
  ): Promise<ServicePayload<null>> {
    await this.rolesService.deleteGlobal(params.id);
    return { detail: 'Rol global eliminado correctamente.', data: null };
  }

  @Get('users')
  @RequirePermissions(PLATFORM_PERMISSIONS.viewUsers)
  @ApiOperation({ summary: 'Listar usuarios de la aplicación' })
  async users(): Promise<ServicePayload<PlatformUserResponse[]>> {
    return { data: await this.usersService.list() };
  }

  @Get('user-options')
  @RequirePermissions(PLATFORM_PERMISSIONS.viewUsers)
  @ApiOperation({
    summary: 'Listar empresas y roles disponibles para usuarios',
  })
  async userOptions(): Promise<ServicePayload<PlatformUserOptionsResponse>> {
    return { data: await this.usersService.options() };
  }

  @Put('users/:id')
  @RequirePermissions(PLATFORM_PERMISSIONS.saveUsers)
  @ApiOperation({ summary: 'Crear o actualizar un usuario de la aplicación' })
  async saveUser(
    @Param() params: ParamsIdDto,
    @Body() dto: SavePlatformUserDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<PlatformUserResponse>> {
    return {
      detail: 'Usuario guardado correctamente.',
      data: await this.usersService.save(params.id, dto, req.user.sub),
    };
  }

  @Delete('users/:id')
  @RequirePermissions(PLATFORM_PERMISSIONS.saveUsers)
  @ApiOperation({ summary: 'Eliminar un usuario de la aplicación' })
  async deleteUser(
    @Param() params: ParamsIdDto,
    @Request() req: RequestWithUser,
  ): Promise<ServicePayload<null>> {
    await this.usersService.delete(params.id, req.user.sub);
    return { detail: 'Usuario eliminado correctamente.', data: null };
  }
}
