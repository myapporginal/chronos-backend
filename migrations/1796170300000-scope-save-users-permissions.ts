import { MigrationInterface, QueryRunner } from 'typeorm';

const SUPER_ADMIN_ROLE_ID = '0b09d0db-faac-4e6b-96f1-bcf702b136dc';
const COMPANY_ADMIN_ROLE_ID = '55c2cd14-fa96-464b-a2c9-d2e193cda5cc';
const SAVE_USERS_GLOBAL_ID = '4ed0b348-f6f5-433f-8ef9-63dd3b818958';
const SAVE_USERS_OWN_COMPANY_ID = '9adce3a8-7314-4f21-a76e-b093e2fa5e04';

export class ScopeSaveUsersPermissions1796170300000 implements MigrationInterface {
  name = 'ScopeSaveUsersPermissions1796170300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "permissions"
      SET
        "name" = 'save:users:global',
        "description" = 'Administrar usuarios de toda la aplicación',
        "is_active" = true
      WHERE "id" = '${SAVE_USERS_GLOBAL_ID}'
        AND "name" = 'save:users'
    `);
    await queryRunner.query(`
      INSERT INTO "permissions" ("id", "name", "description", "is_active") VALUES
        ('${SAVE_USERS_GLOBAL_ID}', 'save:users:global', 'Administrar usuarios de toda la aplicación', true),
        ('${SAVE_USERS_OWN_COMPANY_ID}', 'save:users:own-company', 'Administrar usuarios de la empresa', true)
      ON CONFLICT ("name") DO UPDATE SET
        "description" = EXCLUDED."description",
        "is_active" = true
    `);

    await this.enableRolePermission(
      queryRunner,
      'a0650732-2601-469a-abd5-8e2011c0b572',
      SUPER_ADMIN_ROLE_ID,
      SAVE_USERS_GLOBAL_ID,
    );
    await this.enableRolePermission(
      queryRunner,
      '5a2cffc5-a6cd-4faa-bc4d-1f4f36ee8702',
      COMPANY_ADMIN_ROLE_ID,
      SAVE_USERS_OWN_COMPANY_ID,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "roles_permissions" WHERE "id" = $1`, [
      '5a2cffc5-a6cd-4faa-bc4d-1f4f36ee8702',
    ]);
    await queryRunner.query(`DELETE FROM "permissions" WHERE "id" = $1`, [
      SAVE_USERS_OWN_COMPANY_ID,
    ]);
    await queryRunner.query(`
      UPDATE "permissions"
      SET
        "name" = 'save:users',
        "description" = 'Guardar usuarios'
      WHERE "id" = '${SAVE_USERS_GLOBAL_ID}'
        AND "name" = 'save:users:global'
    `);
  }

  private async enableRolePermission(
    queryRunner: QueryRunner,
    id: string,
    roleId: string,
    permissionId: string,
  ): Promise<void> {
    await queryRunner.query(
      `
        UPDATE "roles_permissions"
        SET "enabled" = true
        WHERE "role_id" = $1 AND "permission_id" = $2
      `,
      [roleId, permissionId],
    );
    await queryRunner.query(
      `
        INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled")
        SELECT $1::uuid, $2::uuid, $3::uuid, true
        WHERE NOT EXISTS (
          SELECT 1
          FROM "roles_permissions"
          WHERE "role_id" = $2 AND "permission_id" = $3
        )
        ON CONFLICT ("id") DO UPDATE SET
          "role_id" = EXCLUDED."role_id",
          "permission_id" = EXCLUDED."permission_id",
          "enabled" = true
      `,
      [id, roleId, permissionId],
    );
  }
}
