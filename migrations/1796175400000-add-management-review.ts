import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddManagementReview1796175400000 implements MigrationInterface {
  name = 'AddManagementReview1796175400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."sst_annual_plan_activities_source_enum" ADD VALUE IF NOT EXISTS 'management_review_decision'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."management_reviews_status_enum" AS ENUM('draft', 'closed_pending_communication', 'completed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."management_review_topics_status_enum" AS ENUM('reviewed', 'information_gap', 'not_relevant_with_justification')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."management_review_decisions_type_enum" AS ENUM('preventive', 'corrective', 'improvement', 'strategic')`,
    );
    await queryRunner.query(`
      CREATE TABLE "management_reviews" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "year" smallint NOT NULL,
        "review_date" date NOT NULL,
        "current_version" smallint NOT NULL DEFAULT 1,
        "status" "public"."management_reviews_status_enum" NOT NULL DEFAULT 'draft',
        "participants" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "UQ_management_review_company_year" UNIQUE ("company_id", "year"),
        CONSTRAINT "PK_management_reviews" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "management_review_topics" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "review_id" uuid NOT NULL,
        "topic_key" character varying(80) NOT NULL,
        "status" "public"."management_review_topics_status_enum" NOT NULL,
        "conclusion" text NOT NULL,
        "source_references" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "UQ_management_review_topic" UNIQUE ("review_id", "topic_key"),
        CONSTRAINT "PK_management_review_topics" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "management_review_decisions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "review_id" uuid NOT NULL,
        "type" "public"."management_review_decisions_type_enum" NOT NULL,
        "title" character varying(180) NOT NULL,
        "description" text NOT NULL,
        "responsible_name" character varying(180) NOT NULL,
        "target_date" date NOT NULL,
        "resources" text NOT NULL,
        "annual_plan_activity_id" uuid,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "PK_management_review_decisions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "management_review_authorities" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "role_title" character varying(180) NOT NULL,
        "valid_from" date NOT NULL,
        "valid_until" date NOT NULL,
        "designation_evidence_document_id" uuid NOT NULL,
        "configured_by" uuid NOT NULL,
        CONSTRAINT "CHK_management_review_authority_dates" CHECK ("valid_until" >= "valid_from"),
        CONSTRAINT "PK_management_review_authorities" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "management_review_acceptances" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "review_id" uuid NOT NULL,
        "version" smallint NOT NULL,
        "accepted_by" uuid NOT NULL,
        "accepted_at" TIMESTAMPTZ NOT NULL,
        "authority_type" character varying(40) NOT NULL,
        "role_snapshot" character varying(180) NOT NULL,
        "declaration_version" character varying(80) NOT NULL,
        "declaration_text" text NOT NULL,
        "snapshot" jsonb NOT NULL,
        "snapshot_hash" character(64) NOT NULL,
        CONSTRAINT "UQ_management_review_acceptance_version" UNIQUE ("review_id", "version"),
        CONSTRAINT "PK_management_review_acceptances" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "management_review_communications" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "review_id" uuid NOT NULL,
        "communicated_on" date NOT NULL,
        "medium" character varying(180) NOT NULL,
        "covers_committee" boolean NOT NULL,
        "covers_sst_responsible" boolean NOT NULL,
        "evidence_document_id" uuid NOT NULL,
        "recorded_by" uuid NOT NULL,
        CONSTRAINT "CHK_management_review_communication_audience" CHECK ("covers_committee" OR "covers_sst_responsible"),
        CONSTRAINT "PK_management_review_communications" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_management_review_authority_active" ON "management_review_authorities" ("company_id", "user_id", "valid_from", "valid_until") WHERE "deleted_at" IS NULL`,
    );
    await this.addForeignKeys(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'management_review_communications',
      'management_review_acceptances',
      'management_review_authorities',
      'management_review_decisions',
      'management_review_topics',
      'management_reviews',
    ]) {
      await queryRunner.query(`DROP TABLE "${table}"`);
    }
    await queryRunner.query(
      `DROP TYPE "public"."management_review_decisions_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."management_review_topics_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."management_reviews_status_enum"`,
    );
    await queryRunner.query(
      `UPDATE "sst_annual_plan_activities" SET "source" = 'manual', "source_id" = NULL WHERE "source" = 'management_review_decision'`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_annual_plan_activities" ALTER COLUMN "source" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."sst_annual_plan_activities_source_enum" RENAME TO "sst_annual_plan_activities_source_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_annual_plan_activities_source_enum" AS ENUM('manual', 'training', 'priority_risk', 'control_measure', 'investigation_action')`,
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
  }

  private async addForeignKeys(queryRunner: QueryRunner): Promise<void> {
    const queries = [
      `ALTER TABLE "management_reviews" ADD CONSTRAINT "FK_management_review_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
      `ALTER TABLE "management_reviews" ADD CONSTRAINT "FK_management_review_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "management_reviews" ADD CONSTRAINT "FK_management_review_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "management_review_topics" ADD CONSTRAINT "FK_management_review_topic_review" FOREIGN KEY ("review_id") REFERENCES "management_reviews"("id") ON DELETE CASCADE`,
      `ALTER TABLE "management_review_topics" ADD CONSTRAINT "FK_management_review_topic_user" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "management_review_decisions" ADD CONSTRAINT "FK_management_review_decision_review" FOREIGN KEY ("review_id") REFERENCES "management_reviews"("id") ON DELETE CASCADE`,
      `ALTER TABLE "management_review_decisions" ADD CONSTRAINT "FK_management_review_decision_activity" FOREIGN KEY ("annual_plan_activity_id") REFERENCES "sst_annual_plan_activities"("id") ON DELETE SET NULL`,
      `ALTER TABLE "management_review_decisions" ADD CONSTRAINT "FK_management_review_decision_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "management_review_decisions" ADD CONSTRAINT "FK_management_review_decision_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "management_review_authorities" ADD CONSTRAINT "FK_management_review_authority_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
      `ALTER TABLE "management_review_authorities" ADD CONSTRAINT "FK_management_review_authority_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE`,
      `ALTER TABLE "management_review_authorities" ADD CONSTRAINT "FK_management_review_authority_evidence" FOREIGN KEY ("designation_evidence_document_id") REFERENCES "evidence_documents"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "management_review_authorities" ADD CONSTRAINT "FK_management_review_authority_configurator" FOREIGN KEY ("configured_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "management_review_acceptances" ADD CONSTRAINT "FK_management_review_acceptance_review" FOREIGN KEY ("review_id") REFERENCES "management_reviews"("id") ON DELETE CASCADE`,
      `ALTER TABLE "management_review_acceptances" ADD CONSTRAINT "FK_management_review_acceptance_user" FOREIGN KEY ("accepted_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "management_review_communications" ADD CONSTRAINT "FK_management_review_communication_review" FOREIGN KEY ("review_id") REFERENCES "management_reviews"("id") ON DELETE CASCADE`,
      `ALTER TABLE "management_review_communications" ADD CONSTRAINT "FK_management_review_communication_evidence" FOREIGN KEY ("evidence_document_id") REFERENCES "evidence_documents"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "management_review_communications" ADD CONSTRAINT "FK_management_review_communication_user" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    ];
    for (const query of queries) await queryRunner.query(query);
  }
}
