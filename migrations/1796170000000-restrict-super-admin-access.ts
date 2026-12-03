import { MigrationInterface, QueryRunner } from 'typeorm';

const SUPER_ADMIN_ROLE_ID = '0b09d0db-faac-4e6b-96f1-bcf702b136dc';

export class RestrictSuperAdminAccess1796170000000 implements MigrationInterface {
  name = 'RestrictSuperAdminAccess1796170000000';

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
        ('9adce3a8-7314-4f21-a76e-b093e2fa5e02', 'save:roles:global', 'Administrar roles globales de la aplicación', true)
      ON CONFLICT ("name") DO UPDATE SET
        "description" = EXCLUDED."description",
        "is_active" = true
    `);
    await queryRunner.query(
      `DELETE FROM "roles_permissions" WHERE "role_id" = $1`,
      [SUPER_ADMIN_ROLE_ID],
    );
    await queryRunner.query(`
      INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled") VALUES
        ('020d88b9-5d26-40b5-b57a-0ff8176a72a4', '${SUPER_ADMIN_ROLE_ID}', 'a6675003-70bf-43d1-892e-f6862c60afcc', true),
        ('a0650732-2601-469a-abd5-8e2011c0b572', '${SUPER_ADMIN_ROLE_ID}', '4ed0b348-f6f5-433f-8ef9-63dd3b818958', true),
        ('1ecb9092-eb26-4f52-85b5-8b747918c207', '${SUPER_ADMIN_ROLE_ID}', '9adce3a8-7314-4f21-a76e-b093e2fa5e01', true),
        ('e3175b91-ae6a-452b-90ab-f811741efdc5', '${SUPER_ADMIN_ROLE_ID}', '9adce3a8-7314-4f21-a76e-b093e2fa5e02', true)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "roles_permissions" WHERE "role_id" = $1`,
      [SUPER_ADMIN_ROLE_ID],
    );
    await queryRunner.query(`
      INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled") VALUES
        ('020d88b9-5d26-40b5-b57a-0ff8176a72a4', '${SUPER_ADMIN_ROLE_ID}', 'a6675003-70bf-43d1-892e-f6862c60afcc', true),
        ('a0650732-2601-469a-abd5-8e2011c0b572', '${SUPER_ADMIN_ROLE_ID}', '4ed0b348-f6f5-433f-8ef9-63dd3b818958', true),
        ('1ecb9092-eb26-4f52-85b5-8b747918c207', '${SUPER_ADMIN_ROLE_ID}', '7b7399a0-5943-4eed-a080-1969cd2fa350', true),
        ('e3175b91-ae6a-452b-90ab-f811741efdc5', '${SUPER_ADMIN_ROLE_ID}', '4688a5e9-4f9b-481d-b8c1-bc6a346bcf3c', true),
        ('434a880a-b211-42f6-837b-c908f641ff34', '${SUPER_ADMIN_ROLE_ID}', 'f2e45e7b-0d41-47d2-8d5e-c9b1a072002e', true),
        ('08d47183-f6c9-48df-aa9e-80012111fc04', '${SUPER_ADMIN_ROLE_ID}', 'c04f6a21-8b3b-497e-8462-706b8707d02f', true),
        ('e8aa3a46-3726-4ca2-8d54-e51a2c0f0ecd', '${SUPER_ADMIN_ROLE_ID}', '260c1274-b925-400c-ba5c-32cd5db19771', true),
        ('d942f446-a37d-4896-8d47-5870a8f818e6', '${SUPER_ADMIN_ROLE_ID}', 'e6c8f5d1-2c4e-4b0a-9f3d-1e7c6b8d4a5f', true),
        ('5b0f372a-16dc-49cd-a937-b5670a823e04', '${SUPER_ADMIN_ROLE_ID}', 'f63f8158-4a7d-46ed-9bb0-9dbe70a80e99', true),
        ('ab446f26-5a0a-4b72-b5d7-9235a663e505', '${SUPER_ADMIN_ROLE_ID}', 'ef60a4c8-3dd8-4c55-ab8e-f2260ecacc65', true),
        ('8be1c9e8-5564-4b9a-852f-3a40a6cd466c', '${SUPER_ADMIN_ROLE_ID}', 'a096c1b2-0247-49d0-b294-3cfc1a224e9d', true),
        ('8be1c9e8-5564-4b9a-852f-3a40a6cd466d', '${SUPER_ADMIN_ROLE_ID}', 'c5ed8297-992e-4c17-9d8f-530aa29e40b4', true),
        ('34faa2c3-079e-47ac-8cfb-db0e8aa086b2', '${SUPER_ADMIN_ROLE_ID}', '05d7d0d5-54de-4f40-82b5-a7d79e9c0286', true),
        ('d9087992-4ac3-49ba-a33b-b97a82919d9b', '${SUPER_ADMIN_ROLE_ID}', '12f049b6-e2f0-467d-a328-f4605d4aa7b4', true),
        ('9ca2547b-3d84-415d-b24b-970aa4c82e7c', '${SUPER_ADMIN_ROLE_ID}', '1f313c44-2c98-4f06-997e-e5b76d2248f8', true),
        ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc101', '${SUPER_ADMIN_ROLE_ID}', 'd41fd8de-cfe7-41e3-8a4c-fb7413477a01', true),
        ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc102', '${SUPER_ADMIN_ROLE_ID}', 'd41fd8de-cfe7-41e3-8a4c-fb7413477a02', true),
        ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc105', '${SUPER_ADMIN_ROLE_ID}', 'd41fd8de-cfe7-41e3-8a4c-fb7413477a03', true),
        ('42004ae6-6b8e-49d6-91a5-835b827e7b01', '${SUPER_ADMIN_ROLE_ID}', 'c82ef239-8d96-47fa-864f-9851209b4301', true),
        ('42004ae6-6b8e-49d6-91a5-835b827e7b02', '${SUPER_ADMIN_ROLE_ID}', 'c82ef239-8d96-47fa-864f-9851209b4302', true)
      ON CONFLICT ("id") DO NOTHING
    `);
    await queryRunner.query(`
      DELETE FROM "roles_permissions"
      WHERE "permission_id" IN (
        '9adce3a8-7314-4f21-a76e-b093e2fa5e01',
        '9adce3a8-7314-4f21-a76e-b093e2fa5e02'
      )
    `);
    await queryRunner.query(`
      DELETE FROM "permissions"
      WHERE "id" IN (
        '9adce3a8-7314-4f21-a76e-b093e2fa5e01',
        '9adce3a8-7314-4f21-a76e-b093e2fa5e02'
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
