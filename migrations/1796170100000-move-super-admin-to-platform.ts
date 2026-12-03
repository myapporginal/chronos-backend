import { MigrationInterface, QueryRunner } from 'typeorm';

const SUPER_ADMIN_ROLE_ID = '0b09d0db-faac-4e6b-96f1-bcf702b136dc';
const DEFAULT_USER_ID = '160c6f3d-d396-45e4-b62c-f97efc6d7953';
const DEFAULT_COMPANY_ID = '570d759b-6b5f-46a7-a2ba-0699172b4782';

export class MoveSuperAdminToPlatform1796170100000 implements MigrationInterface {
  name = 'MoveSuperAdminToPlatform1796170100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "users" SET "company_id" = NULL WHERE "role_id" = $1`,
      [SUPER_ADMIN_ROLE_ID],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        UPDATE "users"
        SET "company_id" = $1
        WHERE "id" = $2
          AND "company_id" IS NULL
          AND EXISTS (SELECT 1 FROM "companies" WHERE "id" = $1)
      `,
      [DEFAULT_COMPANY_ID, DEFAULT_USER_ID],
    );
  }
}
