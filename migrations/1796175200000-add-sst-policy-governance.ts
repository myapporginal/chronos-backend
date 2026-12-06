import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSstPolicyGovernance1796175200000 implements MigrationInterface {
  name = 'AddSstPolicyGovernance1796175200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'sst_policy_version'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'sst_policy_dissemination'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_policy_versions_source_type_enum" AS ENUM('authored', 'imported')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_policy_versions_status_enum" AS ENUM('draft', 'pending_approval', 'published', 'superseded')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_policy_disseminations_audience_enum" AS ENUM('copasst_or_vigia', 'organization')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_policy_disseminations_method_enum" AS ENUM('email', 'intranet', 'physical_posting', 'meeting', 'induction', 'training', 'other')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_policy_reviews_outcome_enum" AS ENUM('unchanged', 'update_required')`,
    );

    await queryRunner.query(`
      CREATE TABLE "sst_policy_versions" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "version_number" smallint NOT NULL,
        "source_type" "public"."sst_policy_versions_source_type_enum" NOT NULL,
        "title" character varying(180) NOT NULL, "body" text,
        "effective_date" date NOT NULL,
        "company_specific_confirmed" boolean NOT NULL,
        "scope_confirmed" boolean NOT NULL,
        "hazard_control_confirmed" boolean NOT NULL,
        "worker_protection_confirmed" boolean NOT NULL,
        "legal_compliance_confirmed" boolean NOT NULL,
        "status" "public"."sst_policy_versions_status_enum" NOT NULL DEFAULT 'draft',
        "signed_document_id" uuid, "signed_evidence_version_id" uuid,
        "published_at" TIMESTAMP WITH TIME ZONE, "published_by" uuid,
        "created_by" uuid NOT NULL, "updated_by" uuid NOT NULL,
        CONSTRAINT "CHK_sst_policy_version_number" CHECK ("version_number" > 0),
        CONSTRAINT "PK_sst_policy_versions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_policy_publication_acceptances" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "policy_version_id" uuid NOT NULL,
        "representative_id" uuid NOT NULL, "accepted_by" uuid NOT NULL,
        "accepted_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "role_snapshot" character varying(180) NOT NULL,
        "declaration_version" character varying(60) NOT NULL,
        "declaration_text" text NOT NULL, "snapshot" jsonb NOT NULL,
        "snapshot_hash" character(64) NOT NULL,
        CONSTRAINT "PK_sst_policy_publication_acceptances" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_policy_disseminations" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "policy_version_id" uuid NOT NULL,
        "audience" "public"."sst_policy_disseminations_audience_enum" NOT NULL,
        "method" "public"."sst_policy_disseminations_method_enum" NOT NULL,
        "communicated_at" date NOT NULL,
        "access_channel" character varying(240) NOT NULL,
        "employee_target" integer NOT NULL DEFAULT 0,
        "employee_reached" integer NOT NULL DEFAULT 0,
        "contractor_target" integer NOT NULL DEFAULT 0,
        "contractor_reached" integer NOT NULL DEFAULT 0,
        "copasst_period_id" uuid, "notes" text, "created_by" uuid NOT NULL,
        CONSTRAINT "CHK_sst_policy_dissemination_counts" CHECK (
          "employee_target" >= 0 AND "employee_reached" >= 0 AND
          "contractor_target" >= 0 AND "contractor_reached" >= 0 AND
          "employee_reached" <= "employee_target" AND
          "contractor_reached" <= "contractor_target"
        ),
        CONSTRAINT "PK_sst_policy_disseminations" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_policy_reviews" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "policy_version_id" uuid NOT NULL,
        "year" smallint NOT NULL, "reviewed_at" date NOT NULL,
        "outcome" "public"."sst_policy_reviews_outcome_enum" NOT NULL,
        "access_confirmed" boolean NOT NULL, "notes" text,
        "reviewed_by" uuid NOT NULL,
        CONSTRAINT "CHK_sst_policy_review_year" CHECK ("year" BETWEEN 2000 AND 2200),
        CONSTRAINT "PK_sst_policy_reviews" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_sst_policy_company_version" ON "sst_policy_versions" ("company_id", "version_number") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_sst_policy_one_working" ON "sst_policy_versions" ("company_id") WHERE "status" IN ('draft', 'pending_approval') AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_sst_policy_one_published" ON "sst_policy_versions" ("company_id") WHERE "status" = 'published' AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_sst_policy_acceptance_version" ON "sst_policy_publication_acceptances" ("policy_version_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_sst_policy_dissemination_version" ON "sst_policy_disseminations" ("policy_version_id", "audience", "communicated_at") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_sst_policy_review_company_year" ON "sst_policy_reviews" ("company_id", "year") WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "sst_policy_versions" ADD CONSTRAINT "FK_sst_policy_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_versions" ADD CONSTRAINT "FK_sst_policy_signed_document" FOREIGN KEY ("signed_document_id") REFERENCES "evidence_documents"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_versions" ADD CONSTRAINT "FK_sst_policy_signed_version" FOREIGN KEY ("signed_evidence_version_id") REFERENCES "evidence_versions"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_versions" ADD CONSTRAINT "FK_sst_policy_publisher" FOREIGN KEY ("published_by") REFERENCES "users"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_versions" ADD CONSTRAINT "FK_sst_policy_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_versions" ADD CONSTRAINT "FK_sst_policy_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_publication_acceptances" ADD CONSTRAINT "FK_sst_policy_acceptance_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_publication_acceptances" ADD CONSTRAINT "FK_sst_policy_acceptance_version" FOREIGN KEY ("policy_version_id") REFERENCES "sst_policy_versions"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_publication_acceptances" ADD CONSTRAINT "FK_sst_policy_acceptance_representative" FOREIGN KEY ("representative_id") REFERENCES "legal_representatives"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_publication_acceptances" ADD CONSTRAINT "FK_sst_policy_acceptance_user" FOREIGN KEY ("accepted_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_disseminations" ADD CONSTRAINT "FK_sst_policy_dissemination_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_disseminations" ADD CONSTRAINT "FK_sst_policy_dissemination_version" FOREIGN KEY ("policy_version_id") REFERENCES "sst_policy_versions"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_disseminations" ADD CONSTRAINT "FK_sst_policy_dissemination_copasst" FOREIGN KEY ("copasst_period_id") REFERENCES "copasst_periods"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_disseminations" ADD CONSTRAINT "FK_sst_policy_dissemination_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_reviews" ADD CONSTRAINT "FK_sst_policy_review_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_reviews" ADD CONSTRAINT "FK_sst_policy_review_version" FOREIGN KEY ("policy_version_id") REFERENCES "sst_policy_versions"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_policy_reviews" ADD CONSTRAINT "FK_sst_policy_review_user" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "evidence_documents" WHERE "id" IN (SELECT "document_id" FROM "evidence_links" WHERE "target_type"::text IN ('sst_policy_version', 'sst_policy_dissemination'))`,
    );
    await queryRunner.query(`DROP TABLE "sst_policy_reviews"`);
    await queryRunner.query(`DROP TABLE "sst_policy_disseminations"`);
    await queryRunner.query(`DROP TABLE "sst_policy_publication_acceptances"`);
    await queryRunner.query(`DROP TABLE "sst_policy_versions"`);
    await queryRunner.query(
      `DROP TYPE "public"."sst_policy_reviews_outcome_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_policy_disseminations_method_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_policy_disseminations_audience_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_policy_versions_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_policy_versions_source_type_enum"`,
    );

    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report', 'investigation_action', 'copasst_period', 'copasst_commitment', 'coexistence_period')`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
    );
  }
}
