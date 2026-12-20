import { ConflictException } from '@common/exceptions/conflict.exception';
import { ForbiddenException } from '@common/exceptions/forbidden.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Brackets, DataSource, In, IsNull, Repository } from 'typeorm';
import { Permission } from '../permissions/permission.entity';
import { RolePermission } from '../role-permissions/role-permission.entity';
import { Role, RoleEnum } from './role.entity';
import { SaveRoleDto } from './dtos/save-role.dto';
import { isSystemRole } from './system-role.catalog';

export interface PermissionResponse {
  id: string;
  name: string;
  description: string | null;
}

export interface RoleResponse {
  id: string;
  name: string;
  description: string | null;
  permissions: PermissionResponse[];
  user_count: number;
  editable: boolean;
}

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role) private readonly roleRepository: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permissionRepository: Repository<Permission>,
    private readonly dataSource: DataSource,
  ) {}

  async listPermissions(tenantId: string): Promise<PermissionResponse[]> {
    const permissions = await this.permissionRepository.find({
      where: [
        { companyId: IsNull(), isActive: true },
        { companyId: tenantId, isActive: true },
      ],
      order: { name: 'ASC' },
    });

    return permissions.map((permission) =>
      this.toPermissionResponse(permission),
    );
  }

  async listGlobalPermissions(): Promise<PermissionResponse[]> {
    const permissions = await this.permissionRepository.find({
      where: { companyId: IsNull(), isActive: true },
      order: { name: 'ASC' },
    });
    return permissions.map((permission) =>
      this.toPermissionResponse(permission),
    );
  }

  async listGlobalRoles(): Promise<RoleResponse[]> {
    const roles = await this.roleRepository.find({
      where: { companyId: IsNull(), isActive: true },
      relations: { rolePermissions: { permission: true }, users: true },
      order: { name: 'ASC' },
    });
    return roles.map((role) =>
      this.toRoleResponse(role, !isSystemRole(role.id)),
    );
  }

  async listRoles(tenantId: string): Promise<RoleResponse[]> {
    const roles = await this.roleRepository
      .createQueryBuilder('role')
      .leftJoinAndSelect(
        'role.rolePermissions',
        'rolePermission',
        'rolePermission.enabled = true',
      )
      .leftJoinAndSelect(
        'rolePermission.permission',
        'permission',
        'permission.is_active = true',
      )
      .loadRelationCountAndMap(
        'role.userCount',
        'role.users',
        'countedUser',
        (query) =>
          query.andWhere('countedUser.company_id = :tenantId', { tenantId }),
      )
      .where(
        new Brackets((query) => {
          query
            .where('role.company_id = :tenantId', { tenantId })
            .orWhere(
              '(role.company_id IS NULL AND role.id != :superAdminRoleId)',
              { superAdminRoleId: RoleEnum.SUPER_ADMIN },
            );
        }),
      )
      .andWhere('role.is_active = true')
      .distinct(true)
      .orderBy('role.name', 'ASC')
      .getMany();

    return roles.map((role) => this.toRoleResponse(role));
  }

  async save(
    id: string,
    dto: SaveRoleDto,
    tenantId: string,
  ): Promise<RoleResponse> {
    const existing = await this.roleRepository.findOne({ where: { id } });
    if (existing && existing.companyId !== tenantId) {
      throw new ForbiddenException(
        'Los roles globales del sistema no se pueden modificar.',
      );
    }

    const permissions = dto.permission_ids.length
      ? await this.permissionRepository.find({
          where: [
            { id: In(dto.permission_ids), companyId: IsNull(), isActive: true },
            { id: In(dto.permission_ids), companyId: tenantId, isActive: true },
          ],
        })
      : [];

    if (permissions.length !== dto.permission_ids.length) {
      throw new ValidationException([
        {
          field: 'permission_ids',
          message:
            'Uno o más permisos no existen o no están disponibles para la empresa.',
        },
      ]);
    }

    const duplicatedName = await this.roleRepository
      .createQueryBuilder('role')
      .where('LOWER(role.name) = LOWER(:name)', { name: dto.name })
      .andWhere('role.company_id = :tenantId', { tenantId })
      .andWhere('role.id != :id', { id })
      .getOne();
    if (duplicatedName) {
      throw new ConflictException(undefined, [
        {
          field: 'name',
          message: 'Ya existe un rol con este nombre en la empresa.',
        },
      ]);
    }

    await this.dataSource.transaction(async (manager) => {
      const role = manager.create(Role, {
        ...(existing ?? {}),
        id,
        companyId: tenantId,
        name: dto.name,
        description: dto.description ?? null,
        isActive: true,
      });
      await manager.save(Role, role);
      await manager.delete(RolePermission, { roleId: id });
      if (permissions.length) {
        await manager.save(
          RolePermission,
          permissions.map((permission) =>
            manager.create(RolePermission, {
              id: randomUUID(),
              roleId: id,
              permissionId: permission.id,
              enabled: true,
            }),
          ),
        );
      }
    });

    return this.findTenantRole(id, tenantId);
  }

  async saveGlobal(id: string, dto: SaveRoleDto): Promise<RoleResponse> {
    const existing = await this.roleRepository.findOne({ where: { id } });
    if (existing?.companyId || (existing && isSystemRole(existing.id))) {
      throw new ForbiddenException(
        'Este rol no se puede administrar desde la configuración global.',
      );
    }

    const permissions = dto.permission_ids.length
      ? await this.permissionRepository.find({
          where: {
            id: In(dto.permission_ids),
            companyId: IsNull(),
            isActive: true,
          },
        })
      : [];
    if (permissions.length !== dto.permission_ids.length) {
      throw new ValidationException([
        {
          field: 'permission_ids',
          message: 'Uno o más permisos globales no están disponibles.',
        },
      ]);
    }

    const duplicatedName = await this.roleRepository
      .createQueryBuilder('role')
      .where('LOWER(role.name) = LOWER(:name)', { name: dto.name })
      .andWhere('role.company_id IS NULL')
      .andWhere('role.id != :id', { id })
      .getOne();
    if (duplicatedName) {
      throw new ConflictException(undefined, [
        { field: 'name', message: 'Ya existe un rol global con este nombre.' },
      ]);
    }

    await this.dataSource.transaction(async (manager) => {
      const role = manager.create(Role, {
        ...(existing ?? {}),
        id,
        companyId: null,
        name: dto.name,
        description: dto.description ?? null,
        isActive: true,
      });
      await manager.save(Role, role);
      await manager.delete(RolePermission, { roleId: id });
      if (permissions.length) {
        await manager.save(
          RolePermission,
          permissions.map((permission) =>
            manager.create(RolePermission, {
              id: randomUUID(),
              roleId: id,
              permissionId: permission.id,
              enabled: true,
            }),
          ),
        );
      }
    });
    return this.findGlobalRole(id);
  }

  async delete(id: string, tenantId: string): Promise<void> {
    const role = await this.roleRepository.findOne({
      where: { id },
      relations: { users: true },
    });
    if (!role || role.companyId !== tenantId) throw new NotFoundException();
    if (role.users.length) {
      throw new ConflictException(
        'No puedes eliminar un rol que todavía tiene personas asignadas.',
      );
    }
    await this.roleRepository.softDelete(id);
  }

  async deleteGlobal(id: string): Promise<void> {
    if (isSystemRole(id)) {
      throw new ForbiddenException(
        'Los roles base del sistema están protegidos.',
      );
    }
    const role = await this.roleRepository.findOne({
      where: { id, companyId: IsNull() },
      relations: { users: true },
    });
    if (!role) throw new NotFoundException();
    if (role.users.length) {
      throw new ConflictException(
        'No puedes eliminar un rol que todavía tiene usuarios asignados.',
      );
    }
    await this.roleRepository.softDelete(id);
  }

  private async findTenantRole(
    id: string,
    tenantId: string,
  ): Promise<RoleResponse> {
    const role = await this.roleRepository.findOne({
      where: { id, companyId: tenantId },
      relations: { rolePermissions: { permission: true }, users: true },
    });
    if (!role) throw new NotFoundException();
    return this.toRoleResponse(role);
  }

  private async findGlobalRole(id: string): Promise<RoleResponse> {
    const role = await this.roleRepository.findOne({
      where: { id, companyId: IsNull() },
      relations: { rolePermissions: { permission: true }, users: true },
    });
    if (!role) throw new NotFoundException();
    return this.toRoleResponse(role, !isSystemRole(role.id));
  }

  private toRoleResponse(
    role: Role,
    editable = role.companyId !== null,
  ): RoleResponse {
    const roleWithCount = role as Role & { userCount?: number };
    return {
      id: role.id,
      name: role.name,
      description: role.description,
      permissions: (role.rolePermissions ?? [])
        .filter(
          (rolePermission) =>
            rolePermission.enabled && rolePermission.permission?.isActive,
        )
        .map((rolePermission) =>
          this.toPermissionResponse(rolePermission.permission),
        )
        .sort((left, right) => left.name.localeCompare(right.name)),
      user_count: roleWithCount.userCount ?? role.users?.length ?? 0,
      editable,
    };
  }

  private toPermissionResponse(permission: Permission): PermissionResponse {
    return {
      id: permission.id,
      name: permission.name,
      description: permission.description,
    };
  }
}
