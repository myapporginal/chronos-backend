import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMaintenanceManagement1796175800000 implements MigrationInterface {
  name = 'AddMaintenanceManagement1796175800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'maintenance_execution'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."maintenance_assets_category_enum" AS ENUM('installation', 'equipment', 'machine', 'tool')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."maintenance_assets_criticality_enum" AS ENUM('low', 'medium', 'high')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."maintenance_assets_status_enum" AS ENUM('active', 'out_of_service', 'retired')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."maintenance_plans_source_type_enum" AS ENUM('manual', 'technical_sheet', 'manufacturer', 'legal', 'other')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."maintenance_plans_trigger_mode_enum" AS ENUM('calendar', 'meter', 'whichever_first')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."maintenance_plans_calendar_interval_unit_enum" AS ENUM('days', 'weeks', 'months', 'years')`,
    );
    await queryRunner.query(`
      CREATE TABLE "maintenance_assets" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "work_center_id" uuid NOT NULL,
        "work_area_id" uuid,
        "code" character varying(80) NOT NULL,
        "name" character varying(180) NOT NULL,
        "category" "public"."maintenance_assets_category_enum" NOT NULL,
        "criticality" "public"."maintenance_assets_criticality_enum" NOT NULL,
        "status" "public"."maintenance_assets_status_enum" NOT NULL,
        "manufacturer" character varying(120),
        "model" character varying(120),
        "serial_number" character varying(120),
        "meter_unit" character varying(40),
        "current_meter" numeric(14,2),
        "meter_updated_on" date,
        "notes" text,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "PK_maintenance_assets" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "maintenance_plans" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "asset_id" uuid NOT NULL,
        "year" smallint NOT NULL,
        "name" character varying(180) NOT NULL,
        "responsible_name" character varying(180) NOT NULL,
        "source_type" "public"."maintenance_plans_source_type_enum" NOT NULL,
        "source_reference" character varying(300) NOT NULL,
        "trigger_mode" "public"."maintenance_plans_trigger_mode_enum" NOT NULL,
        "calendar_interval_value" integer,
        "calendar_interval_unit" "public"."maintenance_plans_calendar_interval_unit_enum",
        "meter_interval" numeric(14,2),
        "meter_unit" character varying(40),
        "next_due_on" date,
        "next_due_meter" numeric(14,2),
        "is_active" boolean NOT NULL DEFAULT true,
        "revision" smallint NOT NULL DEFAULT 1,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "PK_maintenance_plans" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "maintenance_plan_revisions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "plan_id" uuid NOT NULL,
        "revision" smallint NOT NULL,
        "change_reason" character varying(500) NOT NULL,
        "snapshot" jsonb NOT NULL,
        "changed_by" uuid NOT NULL,
        CONSTRAINT "PK_maintenance_plan_revisions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "maintenance_executions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "asset_id" uuid NOT NULL,
        "plan_id" uuid NOT NULL,
        "plan_revision" smallint NOT NULL,
        "plan_snapshot" jsonb NOT NULL,
        "scheduled_due_on" date,
        "scheduled_due_meter" numeric(14,2),
        "performed_on" date NOT NULL,
        "meter_reading" numeric(14,2),
        "provider_name" character varying(180) NOT NULL,
        "report_reference" character varying(180) NOT NULL,
        "result" text NOT NULL,
        "next_due_on" date,
        "next_due_meter" numeric(14,2),
        "created_by" uuid NOT NULL,
        CONSTRAINT "PK_maintenance_executions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_maintenance_asset_company_code" ON "maintenance_assets" ("company_id", LOWER("code")) WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_maintenance_asset_location" ON "maintenance_assets" ("company_id", "work_center_id", "work_area_id", "status") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_maintenance_plan_asset_year_name" ON "maintenance_plans" ("asset_id", "year", LOWER("name")) WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_maintenance_plan_due" ON "maintenance_plans" ("company_id", "year", "is_active", "next_due_on") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_maintenance_plan_revision" ON "maintenance_plan_revisions" ("plan_id", "revision")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_maintenance_execution_plan_date" ON "maintenance_executions" ("plan_id", "performed_on") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_assets" ADD CONSTRAINT "FK_maintenance_asset_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_assets" ADD CONSTRAINT "FK_maintenance_asset_center" FOREIGN KEY ("work_center_id") REFERENCES "work_centers"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_assets" ADD CONSTRAINT "FK_maintenance_asset_area" FOREIGN KEY ("work_area_id") REFERENCES "work_areas"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_assets" ADD CONSTRAINT "FK_maintenance_asset_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_assets" ADD CONSTRAINT "FK_maintenance_asset_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_plans" ADD CONSTRAINT "FK_maintenance_plan_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_plans" ADD CONSTRAINT "FK_maintenance_plan_asset" FOREIGN KEY ("asset_id") REFERENCES "maintenance_assets"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_plans" ADD CONSTRAINT "FK_maintenance_plan_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_plans" ADD CONSTRAINT "FK_maintenance_plan_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_plan_revisions" ADD CONSTRAINT "FK_maintenance_revision_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_plan_revisions" ADD CONSTRAINT "FK_maintenance_revision_plan" FOREIGN KEY ("plan_id") REFERENCES "maintenance_plans"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_plan_revisions" ADD CONSTRAINT "FK_maintenance_revision_actor" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_executions" ADD CONSTRAINT "FK_maintenance_execution_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_executions" ADD CONSTRAINT "FK_maintenance_execution_asset" FOREIGN KEY ("asset_id") REFERENCES "maintenance_assets"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_executions" ADD CONSTRAINT "FK_maintenance_execution_plan" FOREIGN KEY ("plan_id") REFERENCES "maintenance_plans"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "maintenance_executions" ADD CONSTRAINT "FK_maintenance_execution_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "evidence_links" WHERE "target_type" = 'maintenance_execution'`,
    );
    await queryRunner.query(`DROP TABLE "maintenance_executions"`);
    await queryRunner.query(`DROP TABLE "maintenance_plan_revisions"`);
    await queryRunner.query(`DROP TABLE "maintenance_plans"`);
    await queryRunner.query(`DROP TABLE "maintenance_assets"`);
    await queryRunner.query(`DROP TYPE "public"."maintenance_plans_calendar_interval_unit_enum"`);
    await queryRunner.query(`DROP TYPE "public"."maintenance_plans_trigger_mode_enum"`);
    await queryRunner.query(`DROP TYPE "public"."maintenance_plans_source_type_enum"`);
    await queryRunner.query(`DROP TYPE "public"."maintenance_assets_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."maintenance_assets_criticality_enum"`);
    await queryRunner.query(`DROP TYPE "public"."maintenance_assets_category_enum"`);
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'medical_restriction', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report', 'investigation_action', 'copasst_period', 'copasst_commitment', 'coexistence_period', 'sst_policy_version', 'sst_policy_dissemination', 'health_diagnosis_report', 'occupational_medicine_activity')`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."evidence_links_target_type_enum_old"`);
  }
}
