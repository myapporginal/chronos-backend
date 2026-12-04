import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddComplianceCycles1796170400000 implements MigrationInterface {
  name = 'AddComplianceCycles1796170400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."compliance_cycles_status_enum" AS ENUM('active', 'closed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."standard_assessments_preparation_status_enum" AS ENUM('not_started', 'in_progress', 'ready_for_review')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."standard_assessments_self_assessment_status_enum" AS ENUM('not_evaluated', 'compliant', 'non_compliant', 'not_applicable')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."standard_assessment_history_previous_preparation_status_enum" AS ENUM('not_started', 'in_progress', 'ready_for_review')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."standard_assessment_history_new_preparation_status_enum" AS ENUM('not_started', 'in_progress', 'ready_for_review')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."standard_assessment_history_previous_self_assessment_status_enum" AS ENUM('not_evaluated', 'compliant', 'non_compliant', 'not_applicable')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."standard_assessment_history_new_self_assessment_status_enum" AS ENUM('not_evaluated', 'compliant', 'non_compliant', 'not_applicable')`,
    );

    await queryRunner.query(`
      CREATE TABLE "compliance_cycles" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "year" smallint NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "status" "public"."compliance_cycles_status_enum" NOT NULL DEFAULT 'active',
        CONSTRAINT "UQ_compliance_cycles_company_year" UNIQUE ("company_id", "year"),
        CONSTRAINT "PK_compliance_cycles" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "compliance_applicability_versions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "cycle_id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "version" smallint NOT NULL,
        "employee_count" integer NOT NULL,
        "risk_class" smallint NOT NULL,
        "applicable_article" smallint NOT NULL,
        "applicable_standard_count" smallint NOT NULL,
        "effective_from" TIMESTAMP WITH TIME ZONE NOT NULL,
        "effective_to" TIMESTAMP WITH TIME ZONE,
        "created_by" uuid NOT NULL,
        CONSTRAINT "UQ_compliance_applicability_cycle_version" UNIQUE ("cycle_id", "version"),
        CONSTRAINT "PK_compliance_applicability_versions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_compliance_applicability_current"
      ON "compliance_applicability_versions" ("cycle_id")
      WHERE "effective_to" IS NULL AND "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE TABLE "standard_assessments" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "cycle_id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "standard_code" character varying(16) NOT NULL,
        "preparation_status" "public"."standard_assessments_preparation_status_enum" NOT NULL DEFAULT 'not_started',
        "self_assessment_status" "public"."standard_assessments_self_assessment_status_enum" NOT NULL DEFAULT 'not_evaluated',
        "observation" text,
        "reviewed_by" uuid,
        "reviewed_at" TIMESTAMP WITH TIME ZONE,
        "updated_by" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT '1',
        CONSTRAINT "UQ_standard_assessments_cycle_code" UNIQUE ("cycle_id", "standard_code"),
        CONSTRAINT "PK_standard_assessments" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "standard_assessment_history" (
        "id" uuid NOT NULL,
        "assessment_id" uuid NOT NULL,
        "cycle_id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "standard_code" character varying(16) NOT NULL,
        "previous_preparation_status" "public"."standard_assessment_history_previous_preparation_status_enum" NOT NULL,
        "new_preparation_status" "public"."standard_assessment_history_new_preparation_status_enum" NOT NULL,
        "previous_self_assessment_status" "public"."standard_assessment_history_previous_self_assessment_status_enum" NOT NULL,
        "new_self_assessment_status" "public"."standard_assessment_history_new_self_assessment_status_enum" NOT NULL,
        "previous_observation" text,
        "new_observation" text,
        "changed_by" uuid NOT NULL,
        "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_standard_assessment_history" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `ALTER TABLE "compliance_cycles" ADD CONSTRAINT "FK_compliance_cycles_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "compliance_applicability_versions" ADD CONSTRAINT "FK_compliance_applicability_cycle" FOREIGN KEY ("cycle_id") REFERENCES "compliance_cycles"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "compliance_applicability_versions" ADD CONSTRAINT "FK_compliance_applicability_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "compliance_applicability_versions" ADD CONSTRAINT "FK_compliance_applicability_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD CONSTRAINT "FK_standard_assessments_cycle" FOREIGN KEY ("cycle_id") REFERENCES "compliance_cycles"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD CONSTRAINT "FK_standard_assessments_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD CONSTRAINT "FK_standard_assessments_reviewer" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD CONSTRAINT "FK_standard_assessments_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" ADD CONSTRAINT "FK_standard_assessment_history_assessment" FOREIGN KEY ("assessment_id") REFERENCES "standard_assessments"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" ADD CONSTRAINT "FK_standard_assessment_history_cycle" FOREIGN KEY ("cycle_id") REFERENCES "compliance_cycles"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" ADD CONSTRAINT "FK_standard_assessment_history_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" ADD CONSTRAINT "FK_standard_assessment_history_actor" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" DROP CONSTRAINT "FK_standard_assessment_history_actor"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" DROP CONSTRAINT "FK_standard_assessment_history_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" DROP CONSTRAINT "FK_standard_assessment_history_cycle"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" DROP CONSTRAINT "FK_standard_assessment_history_assessment"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP CONSTRAINT "FK_standard_assessments_updater"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP CONSTRAINT "FK_standard_assessments_reviewer"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP CONSTRAINT "FK_standard_assessments_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP CONSTRAINT "FK_standard_assessments_cycle"`,
    );
    await queryRunner.query(
      `ALTER TABLE "compliance_applicability_versions" DROP CONSTRAINT "FK_compliance_applicability_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "compliance_applicability_versions" DROP CONSTRAINT "FK_compliance_applicability_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "compliance_applicability_versions" DROP CONSTRAINT "FK_compliance_applicability_cycle"`,
    );
    await queryRunner.query(
      `ALTER TABLE "compliance_cycles" DROP CONSTRAINT "FK_compliance_cycles_company"`,
    );
    await queryRunner.query(`DROP TABLE "standard_assessment_history"`);
    await queryRunner.query(`DROP TABLE "standard_assessments"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_compliance_applicability_current"`,
    );
    await queryRunner.query(`DROP TABLE "compliance_applicability_versions"`);
    await queryRunner.query(`DROP TABLE "compliance_cycles"`);
    await queryRunner.query(
      `DROP TYPE "public"."standard_assessment_history_new_self_assessment_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."standard_assessment_history_previous_self_assessment_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."standard_assessment_history_new_preparation_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."standard_assessment_history_previous_preparation_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."standard_assessments_self_assessment_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."standard_assessments_preparation_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."compliance_cycles_status_enum"`,
    );
  }
}
