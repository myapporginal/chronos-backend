import { MigrationInterface, QueryRunner } from 'typeorm';

const SUPER_ADMIN_ROLE_ID = '0b09d0db-faac-4e6b-96f1-bcf702b136dc';
const COMPANY_ADMIN_ROLE_ID = '55c2cd14-fa96-464b-a2c9-d2e193cda5cc';

export class RepairPlatformPermissions1796170200000 implements MigrationInterface {
  name = 'RepairPlatformPermissions1796170200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "permissions"
      SET
        "name" = 'show:users:global',
        "description" = 'Ver usuarios de toda la aplicación',
        "is_active" = true
      WHERE "id" = 'a6675003-70bf-43d1-892e-f6862c60afcc'
        AND "name" = 'show:users'
    `);
    await queryRunner.query(`
      UPDATE "permissions"
      SET
        "name" = 'save:users:global',
        "description" = 'Administrar usuarios de toda la aplicación',
        "is_active" = true
      WHERE "id" = '4ed0b348-f6f5-433f-8ef9-63dd3b818958'
        AND "name" = 'save:users'
    `);

    await queryRunner.query(`
      INSERT INTO "permissions" ("id", "name", "description", "is_active") VALUES
        ('a6675003-70bf-43d1-892e-f6862c60afcc', 'show:users:global', 'Ver usuarios de toda la aplicación', true),
        ('4ed0b348-f6f5-433f-8ef9-63dd3b818958', 'save:users:global', 'Administrar usuarios de toda la aplicación', true),
        ('9adce3a8-7314-4f21-a76e-b093e2fa5e01', 'view:roles:global', 'Ver roles globales de la aplicación', true),
        ('9adce3a8-7314-4f21-a76e-b093e2fa5e02', 'save:roles:global', 'Administrar roles globales de la aplicación', true),
        ('9adce3a8-7314-4f21-a76e-b093e2fa5e03', 'show:users:own-company', 'Ver usuarios de la empresa', true),
        ('9adce3a8-7314-4f21-a76e-b093e2fa5e04', 'save:users:own-company', 'Administrar usuarios de la empresa', true)
      ON CONFLICT ("name") DO UPDATE SET
        "description" = EXCLUDED."description",
        "is_active" = true
    `);

    await queryRunner.query(
      `
        UPDATE "roles_permissions"
        SET "enabled" = true
        WHERE "role_id" = $1
          AND "permission_id" IN (
            'a6675003-70bf-43d1-892e-f6862c60afcc',
            '4ed0b348-f6f5-433f-8ef9-63dd3b818958',
            '9adce3a8-7314-4f21-a76e-b093e2fa5e01',
            '9adce3a8-7314-4f21-a76e-b093e2fa5e02'
          )
      `,
      [SUPER_ADMIN_ROLE_ID],
    );

    await queryRunner.query(
      `
        INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled")
        SELECT values_to_insert."id"::uuid, $1::uuid, values_to_insert."permission_id"::uuid, true
        FROM (
          VALUES
            ('020d88b9-5d26-40b5-b57a-0ff8176a72a4', 'a6675003-70bf-43d1-892e-f6862c60afcc'),
            ('a0650732-2601-469a-abd5-8e2011c0b572', '4ed0b348-f6f5-433f-8ef9-63dd3b818958'),
            ('1ecb9092-eb26-4f52-85b5-8b747918c207', '9adce3a8-7314-4f21-a76e-b093e2fa5e01'),
            ('e3175b91-ae6a-452b-90ab-f811741efdc5', '9adce3a8-7314-4f21-a76e-b093e2fa5e02')
        ) AS values_to_insert("id", "permission_id")
        WHERE NOT EXISTS (
          SELECT 1
          FROM "roles_permissions" existing
          WHERE existing."role_id" = $1
            AND existing."permission_id" = values_to_insert."permission_id"::uuid
        )
        ON CONFLICT ("id") DO UPDATE SET
          "role_id" = EXCLUDED."role_id",
          "permission_id" = EXCLUDED."permission_id",
          "enabled" = true
      `,
      [SUPER_ADMIN_ROLE_ID],
    );

    await queryRunner.query(
      `
        UPDATE "roles_permissions"
        SET "enabled" = true
        WHERE "role_id" = $1
          AND "permission_id" = '9adce3a8-7314-4f21-a76e-b093e2fa5e03'
      `,
      [COMPANY_ADMIN_ROLE_ID],
    );

    await queryRunner.query(
      `
        INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled")
        SELECT
          '5a2cffc5-a6cd-4faa-bc4d-1f4f36ee8701'::uuid,
          $1::uuid,
          '9adce3a8-7314-4f21-a76e-b093e2fa5e03'::uuid,
          true
        WHERE NOT EXISTS (
          SELECT 1
          FROM "roles_permissions"
          WHERE "role_id" = $1
            AND "permission_id" = '9adce3a8-7314-4f21-a76e-b093e2fa5e03'
        )
        ON CONFLICT ("id") DO UPDATE SET
          "role_id" = EXCLUDED."role_id",
          "permission_id" = EXCLUDED."permission_id",
          "enabled" = true
      `,
      [COMPANY_ADMIN_ROLE_ID],
    );

    await queryRunner.query(
      `
        INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled")
        SELECT
          '5a2cffc5-a6cd-4faa-bc4d-1f4f36ee8702'::uuid,
          $1::uuid,
          '9adce3a8-7314-4f21-a76e-b093e2fa5e04'::uuid,
          true
        WHERE NOT EXISTS (
          SELECT 1
          FROM "roles_permissions"
          WHERE "role_id" = $1
            AND "permission_id" = '9adce3a8-7314-4f21-a76e-b093e2fa5e04'
        )
        ON CONFLICT ("id") DO UPDATE SET
          "role_id" = EXCLUDED."role_id",
          "permission_id" = EXCLUDED."permission_id",
          "enabled" = true
      `,
      [COMPANY_ADMIN_ROLE_ID],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "roles_permissions" WHERE "id" IN ($1, $2)`,
      [
        '5a2cffc5-a6cd-4faa-bc4d-1f4f36ee8701',
        '5a2cffc5-a6cd-4faa-bc4d-1f4f36ee8702',
      ],
    );
    await queryRunner.query(`
      DELETE FROM "permissions"
      WHERE "id" IN (
        '9adce3a8-7314-4f21-a76e-b093e2fa5e03',
        '9adce3a8-7314-4f21-a76e-b093e2fa5e04'
      )
    `);
    await queryRunner.query(`
      UPDATE "permissions"
      SET
        "name" = 'show:users',
        "description" = 'Ver usuarios'
      WHERE "id" = 'a6675003-70bf-43d1-892e-f6862c60afcc'
        AND "name" = 'show:users:global'
    `);
    await queryRunner.query(`
      UPDATE "permissions"
      SET
        "name" = 'save:users',
        "description" = 'Guardar usuarios'
      WHERE "id" = '4ed0b348-f6f5-433f-8ef9-63dd3b818958'
        AND "name" = 'save:users:global'
    `);
  }
}
