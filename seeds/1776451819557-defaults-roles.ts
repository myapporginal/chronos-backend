import { Role } from '@modules/access-control/roles/role.entity';
import { SYSTEM_ROLES } from '@modules/access-control/roles/system-role.catalog';
import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';

export class DefaultsRoles1776451819557 implements Seeder {
  track = true;

  public async run(dataSource: DataSource): Promise<void> {
    const repository = dataSource.getRepository(Role);

    for (const definition of SYSTEM_ROLES) {
      const existing = await repository.findOne({
        where: { id: definition.id },
        withDeleted: true,
      });
      await repository.save(
        repository.create({
          ...(existing ?? {}),
          id: definition.id,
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
