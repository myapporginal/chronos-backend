import { MigrationInterface, QueryRunner } from 'typeorm';

export class ScopeRoleNamesByCompany1779129600000 implements MigrationInterface {
  name = 'ScopeRoleNamesByCompany1779129600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "roles" DROP CONSTRAINT "UQ_648e3f5447f725579d7d4ffdfb7"',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX "IDX_roles_global_name" ON "roles" (LOWER("name")) WHERE "company_id" IS NULL AND "deleted_at" IS NULL',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX "IDX_roles_company_name" ON "roles" ("company_id", LOWER("name")) WHERE "company_id" IS NOT NULL AND "deleted_at" IS NULL',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "IDX_roles_company_name"');
    await queryRunner.query('DROP INDEX "IDX_roles_global_name"');
    await queryRunner.query(
      'ALTER TABLE "roles" ADD CONSTRAINT "UQ_648e3f5447f725579d7d4ffdfb7" UNIQUE ("name")',
    );
  }
}
