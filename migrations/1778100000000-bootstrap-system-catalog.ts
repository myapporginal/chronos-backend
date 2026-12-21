import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  PERMISSION_CATALOG,
  SYSTEM_ROLES,
} from '../src/modules/access-control/roles/system-role.catalog';

/**
 * Makes a fresh database independent from the optional development seeds.
 * Later migrations add their own grants and the catalog rebuild migration
 * creates the final role-permission matrix.
 */
export class BootstrapSystemCatalog1778100000000 implements MigrationInterface {
  name = 'BootstrapSystemCatalog1778100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const permission of PERMISSION_CATALOG) {
      await queryRunner.query(
        `
          INSERT INTO "permissions" (
            "id", "company_id", "name", "description", "is_active"
          )
          VALUES ($1, NULL, $2, $3, true)
          ON CONFLICT ("name") DO UPDATE SET
            "description" = EXCLUDED."description",
            "is_active" = true,
            "deleted_at" = NULL,
            "updated_at" = now()
        `,
        [permission.id, permission.name, permission.description],
      );
    }

    for (const role of SYSTEM_ROLES) {
      await queryRunner.query(
        `
          INSERT INTO "roles" (
            "id", "company_id", "name", "description", "is_active"
          )
          VALUES ($1, NULL, $2, $3, true)
          ON CONFLICT ("id") DO NOTHING
        `,
        [role.id, role.name, role.description],
      );
    }
  }

  public async down(): Promise<void> {
    // The catalog is shared by later migrations and must not be removed alone.
  }
}
