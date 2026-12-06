import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddResourceAllocations1796175100000 implements MigrationInterface {
  name = 'AddResourceAllocations1796175100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."sst_resource_allocations_status_enum" AS ENUM('draft', 'approved')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_resource_allocation_items_resource_type_enum" AS ENUM('financial', 'human', 'technical', 'physical', 'other')`,
    );
    await queryRunner.query(`
      CREATE TABLE "sst_resource_allocations" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "year" smallint NOT NULL,
        "current_version" smallint NOT NULL DEFAULT 1,
        "status" "public"."sst_resource_allocations_status_enum" NOT NULL DEFAULT 'draft',
        "created_by" uuid NOT NULL, "updated_by" uuid NOT NULL,
        CONSTRAINT "CHK_resource_allocation_year" CHECK ("year" BETWEEN 2000 AND 2200),
        CONSTRAINT "PK_sst_resource_allocations" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_resource_allocation_items" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "allocation_id" uuid NOT NULL, "company_id" uuid NOT NULL,
        "resource_type" "public"."sst_resource_allocation_items_resource_type_enum" NOT NULL,
        "category" character varying(180) NOT NULL, "description" text NOT NULL,
        "funding_source" character varying(180) NOT NULL,
        "planned_amount" numeric(15,2) NOT NULL, "executed_amount" numeric(15,2) NOT NULL DEFAULT 0,
        "responsible_employee_id" uuid, "responsible_name" character varying(180) NOT NULL,
        "annual_plan_activity_id" uuid, "created_by" uuid NOT NULL, "updated_by" uuid NOT NULL,
        CONSTRAINT "CHK_resource_allocation_item_amounts" CHECK ("planned_amount" > 0 AND "executed_amount" >= 0),
        CONSTRAINT "PK_sst_resource_allocation_items" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_resource_allocation_approvals" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "allocation_id" uuid NOT NULL, "version" smallint NOT NULL,
        "representative_id" uuid NOT NULL, "accepted_by" uuid NOT NULL,
        "accepted_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "role_snapshot" character varying(180) NOT NULL,
        "declaration_version" character varying(60) NOT NULL, "declaration_text" text NOT NULL,
        "snapshot" jsonb NOT NULL, "snapshot_hash" character(64) NOT NULL,
        CONSTRAINT "PK_sst_resource_allocation_approvals" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_resource_allocation_company_year" ON "sst_resource_allocations" ("company_id", "year") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_resource_allocation_item_allocation" ON "sst_resource_allocation_items" ("allocation_id", "category") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_resource_allocation_approval_version" ON "sst_resource_allocation_approvals" ("allocation_id", "version") WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocations" ADD CONSTRAINT "FK_resource_allocation_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocations" ADD CONSTRAINT "FK_resource_allocation_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocations" ADD CONSTRAINT "FK_resource_allocation_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" ADD CONSTRAINT "FK_resource_allocation_item_allocation" FOREIGN KEY ("allocation_id") REFERENCES "sst_resource_allocations"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" ADD CONSTRAINT "FK_resource_allocation_item_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" ADD CONSTRAINT "FK_resource_allocation_item_employee" FOREIGN KEY ("responsible_employee_id") REFERENCES "employees"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" ADD CONSTRAINT "FK_resource_allocation_item_activity" FOREIGN KEY ("annual_plan_activity_id") REFERENCES "sst_annual_plan_activities"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" ADD CONSTRAINT "FK_resource_allocation_item_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" ADD CONSTRAINT "FK_resource_allocation_item_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_approvals" ADD CONSTRAINT "FK_resource_allocation_approval_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_approvals" ADD CONSTRAINT "FK_resource_allocation_approval_allocation" FOREIGN KEY ("allocation_id") REFERENCES "sst_resource_allocations"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_approvals" ADD CONSTRAINT "FK_resource_allocation_approval_representative" FOREIGN KEY ("representative_id") REFERENCES "legal_representatives"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_approvals" ADD CONSTRAINT "FK_resource_allocation_approval_user" FOREIGN KEY ("accepted_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );

    await queryRunner.query(
      `INSERT INTO "permissions" ("id", "name", "description", "is_active") VALUES ('ab62ea1d-eac7-48d0-b243-22cd654d2301', 'accept:compliance-documents:own-company', 'Aceptar documentos de cumplimiento en nombre del empleador', true) ON CONFLICT ("name") DO NOTHING`,
    );
    await queryRunner.query(
      `INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled") VALUES ('b677523d-2831-48d8-92dc-9e789fb66e31', '591f92ff-1783-4e71-894f-df78e56972e5', 'ab62ea1d-eac7-48d0-b243-22cd654d2301', true) ON CONFLICT DO NOTHING`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "roles_permissions" WHERE "permission_id" = 'ab62ea1d-eac7-48d0-b243-22cd654d2301'`,
    );
    await queryRunner.query(
      `DELETE FROM "permissions" WHERE "id" = 'ab62ea1d-eac7-48d0-b243-22cd654d2301'`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_approvals" DROP CONSTRAINT "FK_resource_allocation_approval_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_approvals" DROP CONSTRAINT "FK_resource_allocation_approval_representative"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_approvals" DROP CONSTRAINT "FK_resource_allocation_approval_allocation"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_approvals" DROP CONSTRAINT "FK_resource_allocation_approval_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" DROP CONSTRAINT "FK_resource_allocation_item_updater"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" DROP CONSTRAINT "FK_resource_allocation_item_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" DROP CONSTRAINT "FK_resource_allocation_item_activity"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" DROP CONSTRAINT "FK_resource_allocation_item_employee"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" DROP CONSTRAINT "FK_resource_allocation_item_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocation_items" DROP CONSTRAINT "FK_resource_allocation_item_allocation"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocations" DROP CONSTRAINT "FK_resource_allocation_updater"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocations" DROP CONSTRAINT "FK_resource_allocation_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_resource_allocations" DROP CONSTRAINT "FK_resource_allocation_company"`,
    );
    await queryRunner.query(`DROP TABLE "sst_resource_allocation_approvals"`);
    await queryRunner.query(`DROP TABLE "sst_resource_allocation_items"`);
    await queryRunner.query(`DROP TABLE "sst_resource_allocations"`);
    await queryRunner.query(
      `DROP TYPE "public"."sst_resource_allocation_items_resource_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_resource_allocations_status_enum"`,
    );
  }
}
