import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStandardImprovementProjection1796176500000 implements MigrationInterface {
  name = 'AddStandardImprovementProjection1796176500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" DROP CONSTRAINT "CHK_annual_plan_activity_source"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ALTER COLUMN "source" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."sst_annual_plan_activities_source_enum" RENAME TO "sst_annual_plan_activities_source_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_annual_plan_activities_source_enum" AS ENUM('manual', 'training', 'priority_risk', 'control_measure', 'investigation_action', 'management_review_decision', 'standard_assessment')`,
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
      `ALTER TABLE "sst_annual_plan_activities" ADD "source_snapshot" jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ADD CONSTRAINT "CHK_annual_plan_activity_source" CHECK (("source" = 'manual' AND "source_id" IS NULL) OR ("source" <> 'manual' AND "source_id" IS NOT NULL))`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ADD CONSTRAINT "CHK_annual_plan_standard_assessment_snapshot" CHECK ("source" <> 'standard_assessment' OR "source_snapshot" IS NOT NULL)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" DROP CONSTRAINT "CHK_annual_plan_standard_assessment_snapshot"`,
    );
    await queryRunner.query(
      `UPDATE "sst_annual_plan_activities" SET "source" = 'manual', "source_id" = NULL WHERE "source" = 'standard_assessment'`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" DROP COLUMN "source_snapshot"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" DROP CONSTRAINT "CHK_annual_plan_activity_source"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ALTER COLUMN "source" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."sst_annual_plan_activities_source_enum" RENAME TO "sst_annual_plan_activities_source_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_annual_plan_activities_source_enum" AS ENUM('manual', 'training', 'priority_risk', 'control_measure', 'investigation_action', 'management_review_decision')`,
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
      `ALTER TABLE "sst_annual_plan_activities" ADD CONSTRAINT "CHK_annual_plan_activity_source" CHECK (("source" = 'manual' AND "source_id" IS NULL) OR ("source" <> 'manual' AND "source_id" IS NOT NULL))`,
    );
  }
}
