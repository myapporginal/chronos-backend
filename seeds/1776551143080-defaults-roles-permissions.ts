import { Permission } from '@modules/access-control/permissions/permission.entity';
import { RolePermission } from '@modules/access-control/role-permissions/role-permission.entity';
import { SYSTEM_ROLES } from '@modules/access-control/roles/system-role.catalog';
import { randomUUID } from 'crypto';
import { DataSource, In } from 'typeorm';
import { Seeder } from 'typeorm-extension';

export class DefaultsRolesPermissions1776551143080 implements Seeder {
  track = true;

  public async run(dataSource: DataSource): Promise<void> {
    const permissionRepository = dataSource.getRepository(Permission);
    const rolePermissionRepository = dataSource.getRepository(RolePermission);

    for (const role of SYSTEM_ROLES) {
      const permissions = await permissionRepository.find({
        where: { name: In([...role.permissions]), isActive: true },
      });
      if (permissions.length !== role.permissions.length) {
        throw new Error(`No se pudo construir la matriz del rol ${role.name}.`);
      }

      await rolePermissionRepository.delete({ roleId: role.id });
      await rolePermissionRepository.save(
        permissions.map((permission) =>
          rolePermissionRepository.create({
            id: randomUUID(),
            roleId: role.id,
            permissionId: permission.id,
            enabled: true,
          }),
        ),
      );
    }
  }
}
