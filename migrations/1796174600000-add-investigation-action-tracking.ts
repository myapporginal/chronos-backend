import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInvestigationActionTracking1796174600000 implements MigrationInterface {
  name = 'AddInvestigationActionTracking1796174600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_actions_effectiveness_enum" AS ENUM('pending_verification', 'effective', 'partially_effective', 'ineffective')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_action_follow_ups_previous_status_enum" AS ENUM('pending', 'in_progress', 'completed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_action_follow_ups_status_enum" AS ENUM('pending', 'in_progress', 'completed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_action_follow_ups_effectiveness_enum" AS ENUM('pending_verification', 'effective', 'partially_effective', 'ineffective')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."control_measures_source_enum" AS ENUM('manual', 'investigation_action')`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."sst_annual_plan_activities_source_enum" ADD VALUE IF NOT EXISTS 'investigation_action'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'investigation_action'`,
    );

    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ADD "effectiveness" "public"."investigation_actions_effectiveness_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ADD "last_followed_on" date`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ADD "control_measure_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ADD "annual_plan_activity_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ADD "updated_by" uuid`,
    );
    await queryRunner.query(
      `UPDATE "investigation_actions" SET "updated_by" = "created_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ALTER COLUMN "updated_by" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ADD "source" "public"."control_measures_source_enum" NOT NULL DEFAULT 'manual'`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" ADD "source_id" uuid`,
    );

    await queryRunner.query(`
      CREATE TABLE "investigation_action_follow_ups" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "action_id" uuid NOT NULL,
        "previous_status" "public"."investigation_action_follow_ups_previous_status_enum" NOT NULL,
        "status" "public"."investigation_action_follow_ups_status_enum" NOT NULL,
        "followed_on" date NOT NULL,
        "note" character varying(2000) NOT NULL,
        "effectiveness" "public"."investigation_action_follow_ups_effectiveness_enum",
        "created_by" uuid NOT NULL,
        CONSTRAINT "PK_investigation_action_follow_ups" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_investigation_action_follow_ups_action_date" ON "investigation_action_follow_ups" ("action_id", "followed_on", "created_at")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_investigation_action_control_measure" ON "investigation_actions" ("control_measure_id") WHERE "control_measure_id" IS NOT NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_investigation_action_annual_activity" ON "investigation_actions" ("annual_plan_activity_id") WHERE "annual_plan_activity_id" IS NOT NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_control_measure_source" ON "control_measures" ("company_id", "source", "source_id") WHERE "source_id" IS NOT NULL AND "deleted_at" IS NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ADD CONSTRAINT "FK_investigation_actions_control_measure" FOREIGN KEY ("control_measure_id") REFERENCES "control_measures"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ADD CONSTRAINT "FK_investigation_actions_annual_activity" FOREIGN KEY ("annual_plan_activity_id") REFERENCES "sst_annual_plan_activities"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ADD CONSTRAINT "FK_investigation_actions_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_action_follow_ups" ADD CONSTRAINT "FK_investigation_action_follow_ups_action" FOREIGN KEY ("action_id") REFERENCES "investigation_actions"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_action_follow_ups" ADD CONSTRAINT "FK_investigation_action_follow_ups_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "evidence_links" WHERE "target_type" = 'investigation_action'`,
    );
    await queryRunner.query(
      `DELETE FROM "sst_annual_plan_activities" WHERE "source" = 'investigation_action'`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_action_follow_ups" DROP CONSTRAINT "FK_investigation_action_follow_ups_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_action_follow_ups" DROP CONSTRAINT "FK_investigation_action_follow_ups_action"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" DROP CONSTRAINT "FK_investigation_actions_updater"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" DROP CONSTRAINT "FK_investigation_actions_annual_activity"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" DROP CONSTRAINT "FK_investigation_actions_control_measure"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_control_measure_source"`);
    await queryRunner.query(
      `DROP INDEX "IDX_investigation_action_annual_activity"`,
    );
    await queryRunner.query(
      `DROP INDEX "IDX_investigation_action_control_measure"`,
    );
    await queryRunner.query(`DROP TABLE "investigation_action_follow_ups"`);
    await queryRunner.query(
      `ALTER TABLE "control_measures" DROP COLUMN "source_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "control_measures" DROP COLUMN "source"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" DROP COLUMN "updated_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" DROP COLUMN "annual_plan_activity_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" DROP COLUMN "control_measure_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" DROP COLUMN "last_followed_on"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" DROP COLUMN "effectiveness"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."control_measures_source_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."investigation_action_follow_ups_effectiveness_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."investigation_action_follow_ups_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."investigation_action_follow_ups_previous_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."investigation_actions_effectiveness_enum"`,
    );

    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ALTER COLUMN "source" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."sst_annual_plan_activities_source_enum" RENAME TO "sst_annual_plan_activities_source_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_annual_plan_activities_source_enum" AS ENUM('manual', 'training', 'priority_risk', 'control_measure')`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ALTER COLUMN "source" TYPE "public"."sst_annual_plan_activities_source_enum" USING "source"::text::"public"."sst_annual_plan_activities_source_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_annual_plan_activities_source_enum_old"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ALTER COLUMN "source" SET DEFAULT 'manual'`,
    );

    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report')`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
    );
  }
}
