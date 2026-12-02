import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAnnualWorkPlan1778611200000 implements MigrationInterface {
  name = 'AddAnnualWorkPlan1778611200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."sst_annual_plans_status_enum" AS ENUM('draft', 'accepted')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_annual_plan_activities_status_enum" AS ENUM('planned', 'in_progress', 'completed', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_annual_plan_activities_source_enum" AS ENUM('manual', 'training', 'priority_risk')`,
    );
    await queryRunner.query(`
      CREATE TABLE "sst_annual_plans" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "year" smallint NOT NULL,
        "general_objective" text NOT NULL, "general_goal" text NOT NULL,
        "current_version" smallint NOT NULL DEFAULT 1,
        "status" "public"."sst_annual_plans_status_enum" NOT NULL DEFAULT 'draft',
        "created_by" uuid NOT NULL, "updated_by" uuid NOT NULL,
        CONSTRAINT "CHK_annual_plan_year" CHECK ("year" BETWEEN 2000 AND 2200),
        CONSTRAINT "PK_sst_annual_plans" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_annual_plan_activities" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "plan_id" uuid NOT NULL, "company_id" uuid NOT NULL,
        "title" character varying(180) NOT NULL, "objective" text NOT NULL,
        "goal" text NOT NULL, "responsible_employee_id" uuid,
        "responsible_name" character varying(180) NOT NULL, "resources" text NOT NULL,
        "start_date" date NOT NULL, "due_date" date NOT NULL,
        "status" "public"."sst_annual_plan_activities_status_enum" NOT NULL DEFAULT 'planned',
        "completion_date" date,
        "source" "public"."sst_annual_plan_activities_source_enum" NOT NULL DEFAULT 'manual',
        "source_id" uuid, "created_by" uuid NOT NULL, "updated_by" uuid NOT NULL,
        CONSTRAINT "CHK_annual_plan_activity_dates" CHECK ("start_date" <= "due_date"),
        CONSTRAINT "CHK_annual_plan_activity_completion" CHECK (("status" = 'completed' AND "completion_date" IS NOT NULL) OR ("status" <> 'completed' AND "completion_date" IS NULL)),
        CONSTRAINT "CHK_annual_plan_activity_source" CHECK (("source" = 'manual' AND "source_id" IS NULL) OR ("source" <> 'manual' AND "source_id" IS NOT NULL)),
        CONSTRAINT "PK_sst_annual_plan_activities" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_annual_plan_evidence" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "activity_id" uuid NOT NULL,
        "original_name" character varying(255) NOT NULL,
        "storage_key" character varying(500) NOT NULL,
        "mime_type" character varying(100) NOT NULL, "size_bytes" integer NOT NULL,
        "version" smallint NOT NULL, "is_current" boolean NOT NULL DEFAULT true,
        "uploaded_by" uuid NOT NULL,
        CONSTRAINT "PK_sst_annual_plan_evidence" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_annual_plan_acceptances" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "plan_id" uuid NOT NULL, "version" smallint NOT NULL,
        "representative_id" uuid NOT NULL, "accepted_by" uuid NOT NULL,
        "accepted_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "declaration_version" character varying(50) NOT NULL,
        "declaration_text" text NOT NULL, "snapshot" jsonb NOT NULL,
        "snapshot_hash" character(64) NOT NULL,
        CONSTRAINT "PK_sst_annual_plan_acceptances" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_annual_plan_company_year" ON "sst_annual_plans" ("company_id", "year") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_annual_plan_activity_plan_due" ON "sst_annual_plan_activities" ("plan_id", "due_date")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_annual_plan_activity_source" ON "sst_annual_plan_activities" ("plan_id", "source", "source_id") WHERE "source_id" IS NOT NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_annual_plan_evidence_current" ON "sst_annual_plan_evidence" ("activity_id") WHERE "is_current" = true AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_annual_plan_evidence_version" ON "sst_annual_plan_evidence" ("activity_id", "version")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_annual_plan_acceptance_version" ON "sst_annual_plan_acceptances" ("plan_id", "version") WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "sst_annual_plans" ADD CONSTRAINT "FK_annual_plan_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plans" ADD CONSTRAINT "FK_annual_plan_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plans" ADD CONSTRAINT "FK_annual_plan_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ADD CONSTRAINT "FK_annual_plan_activity_plan" FOREIGN KEY ("plan_id") REFERENCES "sst_annual_plans"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ADD CONSTRAINT "FK_annual_plan_activity_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ADD CONSTRAINT "FK_annual_plan_activity_employee" FOREIGN KEY ("responsible_employee_id") REFERENCES "employees"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ADD CONSTRAINT "FK_annual_plan_activity_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ADD CONSTRAINT "FK_annual_plan_activity_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_evidence" ADD CONSTRAINT "FK_annual_plan_evidence_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_evidence" ADD CONSTRAINT "FK_annual_plan_evidence_activity" FOREIGN KEY ("activity_id") REFERENCES "sst_annual_plan_activities"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_evidence" ADD CONSTRAINT "FK_annual_plan_evidence_uploader" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_acceptances" ADD CONSTRAINT "FK_annual_plan_acceptance_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_acceptances" ADD CONSTRAINT "FK_annual_plan_acceptance_plan" FOREIGN KEY ("plan_id") REFERENCES "sst_annual_plans"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_acceptances" ADD CONSTRAINT "FK_annual_plan_acceptance_representative" FOREIGN KEY ("representative_id") REFERENCES "legal_representatives"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_acceptances" ADD CONSTRAINT "FK_annual_plan_acceptance_user" FOREIGN KEY ("accepted_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );

    await queryRunner.query(
      `INSERT INTO "permissions" ("id", "name", "description", "is_active") VALUES ('4c65e913-7a75-4c61-a8e7-b3fe9d233bc2', 'accept:annual-plan:own-company', 'Aceptar el Plan Anual de Trabajo como representante legal', true) ON CONFLICT ("name") DO NOTHING`,
    );
    await queryRunner.query(
      `INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled") VALUES ('f697567c-8d1a-4d60-a9a3-07dbe33caacd', '591f92ff-1783-4e71-894f-df78e56972e5', '4c65e913-7a75-4c61-a8e7-b3fe9d233bc2', true) ON CONFLICT DO NOTHING`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "roles_permissions" WHERE "id" = 'f697567c-8d1a-4d60-a9a3-07dbe33caacd'`,
    );
    await queryRunner.query(
      `DELETE FROM "permissions" WHERE "id" = '4c65e913-7a75-4c61-a8e7-b3fe9d233bc2'`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_acceptances" DROP CONSTRAINT "FK_annual_plan_acceptance_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_acceptances" DROP CONSTRAINT "FK_annual_plan_acceptance_representative"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_acceptances" DROP CONSTRAINT "FK_annual_plan_acceptance_plan"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_acceptances" DROP CONSTRAINT "FK_annual_plan_acceptance_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_evidence" DROP CONSTRAINT "FK_annual_plan_evidence_uploader"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_evidence" DROP CONSTRAINT "FK_annual_plan_evidence_activity"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_evidence" DROP CONSTRAINT "FK_annual_plan_evidence_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" DROP CONSTRAINT "FK_annual_plan_activity_updater"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" DROP CONSTRAINT "FK_annual_plan_activity_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" DROP CONSTRAINT "FK_annual_plan_activity_employee"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" DROP CONSTRAINT "FK_annual_plan_activity_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" DROP CONSTRAINT "FK_annual_plan_activity_plan"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plans" DROP CONSTRAINT "FK_annual_plan_updater"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plans" DROP CONSTRAINT "FK_annual_plan_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plans" DROP CONSTRAINT "FK_annual_plan_company"`,
    );
    await queryRunner.query(`DROP TABLE "sst_annual_plan_acceptances"`);
    await queryRunner.query(`DROP TABLE "sst_annual_plan_evidence"`);
    await queryRunner.query(`DROP TABLE "sst_annual_plan_activities"`);
    await queryRunner.query(`DROP TABLE "sst_annual_plans"`);
    await queryRunner.query(
      `DROP TYPE "public"."sst_annual_plan_activities_source_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_annual_plan_activities_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_annual_plans_status_enum"`,
    );
  }
}
