import { MigrationInterface, QueryRunner } from 'typeorm';

export class ImplementControlMeasures1779043200000 implements MigrationInterface {
  name = 'ImplementControlMeasures1779043200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "control_measures" ALTER COLUMN "company_id" TYPE uuid USING "company_id"::uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ALTER COLUMN "responsible_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ADD "responsible_employee_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ADD "responsible_name" character varying(180)`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ADD "created_by" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ADD "updated_by" uuid`,
    );
    await queryRunner.query(`
      CREATE TABLE "control_measure_evidence" (
        "id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "measure_id" uuid NOT NULL,
        "original_name" character varying(255) NOT NULL,
        "storage_key" character varying(500) NOT NULL,
        "mime_type" character varying(100) NOT NULL,
        "size_bytes" integer NOT NULL,
        "version" smallint NOT NULL,
        "is_current" boolean NOT NULL DEFAULT true,
        "uploaded_by" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        CONSTRAINT "UQ_control_measure_evidence_version" UNIQUE ("measure_id", "version"),
        CONSTRAINT "PK_control_measure_evidence" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_control_measure_evidence_current" ON "control_measure_evidence" ("measure_id") WHERE "is_current" = true AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_control_measures_company_due" ON "control_measures" ("company_id", "due_date")`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ADD CONSTRAINT "FK_control_measures_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ADD CONSTRAINT "FK_control_measures_responsible_employee" FOREIGN KEY ("responsible_employee_id") REFERENCES "employees"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ADD CONSTRAINT "FK_control_measures_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ADD CONSTRAINT "FK_control_measures_updated_by" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measure_evidence" ADD CONSTRAINT "FK_control_measure_evidence_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measure_evidence" ADD CONSTRAINT "FK_control_measure_evidence_measure" FOREIGN KEY ("measure_id") REFERENCES "control_measures"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measure_evidence" ADD CONSTRAINT "FK_control_measure_evidence_uploader" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."sst_annual_plan_activities_source_enum" ADD VALUE IF NOT EXISTS 'control_measure'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "sst_annual_plan_activities" WHERE "source" = 'control_measure'`,
    );
    await queryRunner.query(
      `UPDATE "control_measures" SET "responsible_id" = "created_by" WHERE "responsible_id" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ALTER COLUMN "source" DROP DEFAULT`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_annual_plan_activities_source_enum_old" AS ENUM ('manual', 'training', 'priority_risk')`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ALTER COLUMN "source" TYPE "public"."sst_annual_plan_activities_source_enum_old" USING "source"::text::"public"."sst_annual_plan_activities_source_enum_old"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_annual_plan_activities_source_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."sst_annual_plan_activities_source_enum_old" RENAME TO "sst_annual_plan_activities_source_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ALTER COLUMN "source" SET DEFAULT 'manual'`,
    );
    await queryRunner.query(`DROP TABLE "control_measure_evidence"`);
    await queryRunner.query(
      `ALTER TABLE "control_measures" DROP CONSTRAINT "FK_control_measures_updated_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" DROP CONSTRAINT "FK_control_measures_created_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" DROP CONSTRAINT "FK_control_measures_responsible_employee"`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" DROP CONSTRAINT "FK_control_measures_company"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_control_measures_company_due"`);
    await queryRunner.query(
      `ALTER TABLE "control_measures" DROP COLUMN "updated_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" DROP COLUMN "created_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" DROP COLUMN "responsible_name"`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" DROP COLUMN "responsible_employee_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ALTER COLUMN "responsible_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ALTER COLUMN "company_id" TYPE character varying USING "company_id"::text`,
    );
  }
}
