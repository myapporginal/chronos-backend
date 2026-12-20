import { Permission } from '@modules/access-control/permissions/permission.entity';
import { PERMISSION_CATALOG } from '@modules/access-control/roles/system-role.catalog';
import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';

export class DefaultsPermissions1776550801422 implements Seeder {
  track = true;

  public async run(dataSource: DataSource): Promise<void> {
    const repository = dataSource.getRepository(Permission);

    for (const definition of PERMISSION_CATALOG) {
      const existing = await repository.findOne({
        where: { name: definition.name },
        withDeleted: true,
      });
      await repository.save(
        repository.create({
          ...(existing ?? {}),
          id: existing?.id ?? definition.id,
          companyId: null,
          name: definition.name,
          description: definition.description,
          isActive: true,
          deletedAt: null,
        }),
      );
    }
  }
}
